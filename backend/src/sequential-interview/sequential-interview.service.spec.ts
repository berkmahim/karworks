import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  SequentialInterviewStatus,
} from '@prisma/client';
import { SequentialInterviewService } from './sequential-interview.service';
import { PrismaService } from '../prisma/prisma.service';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';

/**
 * Tests for the sequential-pipeline orchestrator, focused on the change
 * that made HR a real, scored first stage (was an auto-completed
 * placeholder): HR now starts PENDING, is scored via InterviewEvaluation,
 * gates `nextStage`, and feeds the combined score + COMPLETED derivation.
 */

// ── Mocks ────────────────────────────────────────────────────────────────────

const mockPrisma = {
  sequentialInterview: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
  },
  interview: {
    findMany: jest.fn(),
  },
  $transaction: jest.fn(),
};

const mockCodingSubmissions = {
  getInterviewCodingScore: jest.fn(),
};

// The client the $transaction callback receives. Kept module-level so a
// `create` test can inspect exactly what was written for each stage.
const txClient = {
  interview: {
    create: jest.fn(),
    updateMany: jest.fn(),
  },
  sequentialInterview: {
    create: jest.fn(),
  },
};

// ── Fixtures ─────────────────────────────────────────────────────────────────

const CANDIDATE = 'user_seq_1';

const parentRow = {
  id: 'seq_1',
  candidateId: CANDIDATE,
  status: SequentialInterviewStatus.IN_PROGRESS,
  targetJobDescription: null,
  difficulty: InterviewDifficulty.MID,
  createdAt: new Date('2026-05-17T00:00:00Z'),
  completedAt: null,
  hrInterviewId: 'iv_hr',
  technicalInterviewId: 'iv_tech',
  codingInterviewId: 'iv_code',
};

/**
 * Build one child Interview row in the shape `interview.findMany`
 * returns it (with the `evaluation` relation loaded). `evalScore` null
 * → the stage has not been scored yet.
 */
const stageRow = (
  id: string,
  sequentialStage: 'hr' | 'technical' | 'coding',
  category: InterviewCategory,
  evalScore: number | null,
) => ({
  id,
  sequentialStage,
  category,
  status: InterviewStatus.PENDING,
  evaluation: evalScore === null ? null : { overallScore: evalScore },
});

// ── Suite ────────────────────────────────────────────────────────────────────

describe('SequentialInterviewService', () => {
  let service: SequentialInterviewService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SequentialInterviewService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: CodingSubmissionService, useValue: mockCodingSubmissions },
      ],
    }).compile();

    service = module.get<SequentialInterviewService>(
      SequentialInterviewService,
    );
    jest.clearAllMocks();
  });

  // ── findOne ────────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('throws NotFoundException when the flow does not exist', async () => {
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue(null);
      await expect(service.findOne('missing', CANDIDATE)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws ForbiddenException when the flow belongs to another candidate', async () => {
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue({
        ...parentRow,
        candidateId: 'someone_else',
      });
      await expect(service.findOne('seq_1', CANDIDATE)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('points nextStage at HR while the HR stage is unscored', async () => {
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue(parentRow);
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, null),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, null),
        stageRow('iv_code', 'coding', InterviewCategory.LIVE_CODING, null),
      ]);
      mockCodingSubmissions.getInterviewCodingScore.mockResolvedValue(null);

      const result = await service.findOne('seq_1', CANDIDATE);

      expect(result.nextStage).toBe('hr');
      expect(result.combinedScore).toBeNull();
      expect(result.status).toBe(SequentialInterviewStatus.IN_PROGRESS);
    });

    it('advances nextStage to technical and counts HR in the combined score once HR is scored', async () => {
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue(parentRow);
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, 80),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, null),
        stageRow('iv_code', 'coding', InterviewCategory.LIVE_CODING, null),
      ]);
      mockCodingSubmissions.getInterviewCodingScore.mockResolvedValue(null);

      const result = await service.findOne('seq_1', CANDIDATE);

      expect(result.stages.hr.score).toBe(80);
      expect(result.nextStage).toBe('technical');
      // Only HR has scored so far, so it is the whole average.
      expect(result.combinedScore).toBe(80);
    });

    it('marks the flow COMPLETED and averages all three stages once every stage is scored', async () => {
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue(parentRow);
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, 85),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, 70),
        stageRow('iv_code', 'coding', InterviewCategory.LIVE_CODING, null),
      ]);
      // The coding score comes from CodingSubmission, not an evaluation row.
      mockCodingSubmissions.getInterviewCodingScore.mockResolvedValue(60);
      mockPrisma.sequentialInterview.update.mockResolvedValue({});

      const result = await service.findOne('seq_1', CANDIDATE);

      expect(result.status).toBe(SequentialInterviewStatus.COMPLETED);
      expect(result.nextStage).toBeNull();
      // round((85 + 70 + 60) / 3) = 72
      expect(result.combinedScore).toBe(72);
      // Status changed IN_PROGRESS → COMPLETED, so the parent is persisted.
      expect(mockPrisma.sequentialInterview.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'seq_1' },
          data: expect.objectContaining({
            status: SequentialInterviewStatus.COMPLETED,
          }),
        }),
      );
    });

    it('never resurrects an ABANDONED flow even when every stage is scored', async () => {
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue({
        ...parentRow,
        status: SequentialInterviewStatus.ABANDONED,
      });
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, 85),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, 70),
        stageRow('iv_code', 'coding', InterviewCategory.LIVE_CODING, null),
      ]);
      mockCodingSubmissions.getInterviewCodingScore.mockResolvedValue(60);

      const result = await service.findOne('seq_1', CANDIDATE);

      expect(result.status).toBe(SequentialInterviewStatus.ABANDONED);
    });
  });

  // ── create ─────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('creates all three stages PENDING — HR is no longer auto-completed', async () => {
      txClient.interview.create.mockImplementation(
        async ({ data }: { data: { sequentialStage: string } }) => ({
          id: `iv_${data.sequentialStage}`,
          ...data,
        }),
      );
      txClient.sequentialInterview.create.mockResolvedValue(parentRow);
      txClient.interview.updateMany.mockResolvedValue({ count: 3 });
      mockPrisma.$transaction.mockImplementation(
        async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient),
      );
      // create() finishes by delegating to findOne() for the response.
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue(parentRow);
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, null),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, null),
        stageRow('iv_code', 'coding', InterviewCategory.LIVE_CODING, null),
      ]);
      mockCodingSubmissions.getInterviewCodingScore.mockResolvedValue(null);

      const result = await service.create(CANDIDATE, {
        difficulty: InterviewDifficulty.MID,
      });

      // The HR child is the first interview.create call.
      const hrData = (
        txClient.interview.create.mock.calls[0][0] as {
          data: { category: string; status: string; sequentialStage: string };
        }
      ).data;
      expect(hrData).toMatchObject({
        category: InterviewCategory.HR,
        status: InterviewStatus.PENDING,
        sequentialStage: 'hr',
      });

      // None of the three children is created already-completed.
      for (const call of txClient.interview.create.mock.calls) {
        const data = (call[0] as { data: { status: string } }).data;
        expect(data.status).toBe(InterviewStatus.PENDING);
      }

      // Fresh flow → HR is the next stage to take.
      expect(result.nextStage).toBe('hr');
    });
  });

  // ── listByCandidate ─────────────────────────────────────────────────────────

  describe('listByCandidate', () => {
    it('returns the candidate flows newest-first', async () => {
      const rows = [
        {
          id: 'seq_2',
          status: SequentialInterviewStatus.IN_PROGRESS,
          difficulty: InterviewDifficulty.SENIOR,
          createdAt: new Date('2026-05-17T00:00:00Z'),
          completedAt: null,
        },
      ];
      mockPrisma.sequentialInterview.findMany.mockResolvedValue(rows);

      const result = await service.listByCandidate(CANDIDATE);

      expect(result).toEqual(rows);
      expect(mockPrisma.sequentialInterview.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { candidateId: CANDIDATE },
          orderBy: { createdAt: 'desc' },
        }),
      );
    });
  });
});
