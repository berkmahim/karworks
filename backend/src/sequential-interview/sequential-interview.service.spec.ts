import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  JobVisibility,
  SequentialInterviewStatus,
} from '@prisma/client';
import { SequentialInterviewService } from './sequential-interview.service';
import { PrismaService } from '../prisma/prisma.service';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';
import { EmailService } from '../email/email.service';
import { CreditsService } from '../credits/credits.service';
import { JobsService } from '../jobs/jobs.service';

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
  jobPosting: {
    findUnique: jest.fn(),
  },
  $transaction: jest.fn(),
};

const mockCodingSubmissions = {
  getInterviewCodingScore: jest.fn(),
};

const mockEmail = {
  send: jest.fn(),
};

const mockCredits = {
  spend: jest.fn().mockResolvedValue(25),
  grant: jest.fn(),
  getBalance: jest.fn(),
  getOrCreateAccount: jest.fn(),
};

const mockJobs = {
  assertJobApplicationAllowed: jest.fn(),
  buildInterviewContext: jest.fn(),
  markInvitationAccepted: jest.fn(),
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
const flush = () => new Promise((resolve) => setImmediate(resolve));

const parentRow = {
  id: 'seq_1',
  candidateId: CANDIDATE,
  status: SequentialInterviewStatus.IN_PROGRESS,
  targetJobDescription: null,
  customInstructions: null,
  difficulty: InterviewDifficulty.MID,
  codingLanguage: null,
  createdAt: new Date('2026-05-17T00:00:00Z'),
  completedAt: null,
  stages: [
    InterviewCategory.HR,
    InterviewCategory.TECHNICAL,
    InterviewCategory.LIVE_CODING,
  ],
  hrInterviewId: 'iv_hr',
  technicalInterviewId: 'iv_tech',
  codingInterviewId: 'iv_code',
  jobId: null,
  clerkOrgId: null,
};

/**
 * Build one child Interview row in the shape `interview.findMany`
 * returns it (with the `evaluation` relation loaded). `evalScore` null
 * → the stage has not been scored yet.
 */
const stageRow = (
  id: string,
  sequentialStage: 'hr' | 'technical' | 'ai_usage' | 'english' | 'coding',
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
        { provide: EmailService, useValue: mockEmail },
        { provide: CreditsService, useValue: mockCredits },
        { provide: JobsService, useValue: mockJobs },
      ],
    }).compile();

    service = module.get<SequentialInterviewService>(
      SequentialInterviewService,
    );
    jest.clearAllMocks();
    mockJobs.assertJobApplicationAllowed.mockReset();
    mockJobs.buildInterviewContext
      .mockReset()
      .mockImplementation((job: { description: string }) => job.description);
    mockJobs.markInvitationAccepted.mockReset();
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

    it('emails the recruiter when a job-linked flow first transitions to completed', async () => {
      mockPrisma.sequentialInterview.findUnique
        .mockResolvedValueOnce({
          ...parentRow,
          status: SequentialInterviewStatus.IN_PROGRESS,
          completedAt: null,
          jobId: 'job_1',
          clerkOrgId: 'org_1',
        })
        .mockResolvedValueOnce({
          ...parentRow,
          status: SequentialInterviewStatus.COMPLETED,
          jobId: 'job_1',
          clerkOrgId: 'org_1',
          candidate: {
            email: 'candidate@example.com',
            targetRole: 'Frontend Engineer',
          },
          job: {
            title: 'Frontend Engineer',
            recruiter: { email: 'recruiter@example.com' },
          },
        })
        .mockResolvedValueOnce({
          ...parentRow,
          status: SequentialInterviewStatus.COMPLETED,
          jobId: 'job_1',
          clerkOrgId: 'org_1',
          candidate: {
            email: 'candidate@example.com',
            targetRole: 'Frontend Engineer',
          },
          job: { title: 'Frontend Engineer' },
        });
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, 80),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, 80),
        stageRow('iv_code', 'coding', InterviewCategory.LIVE_CODING, null),
      ]);
      mockCodingSubmissions.getInterviewCodingScore.mockResolvedValue(80);
      mockPrisma.sequentialInterview.update.mockResolvedValue({});

      await service.findOne('seq_1', CANDIDATE);
      await flush();

      expect(mockEmail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'recruiter@example.com',
          subject: 'Candidate completed interview: Frontend Engineer',
        }),
      );
      expect(mockEmail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'candidate@example.com',
          subject: 'Interview completed: Frontend Engineer',
          text: expect.not.stringContaining('/results'),
        }),
      );
    });

    it('emails self-serve candidates a results link when their flow completes', async () => {
      process.env.FRONTEND_URL = 'https://app.karworks.test';
      mockPrisma.sequentialInterview.findUnique
        .mockResolvedValueOnce(parentRow)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          ...parentRow,
          status: SequentialInterviewStatus.COMPLETED,
          jobId: null,
          candidate: {
            email: 'candidate@example.com',
            targetRole: 'Frontend Engineer',
          },
          job: null,
        });
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, 80),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, 80),
        stageRow('iv_code', 'coding', InterviewCategory.LIVE_CODING, null),
      ]);
      mockCodingSubmissions.getInterviewCodingScore.mockResolvedValue(80);
      mockPrisma.sequentialInterview.update.mockResolvedValue({});

      await service.findOne('seq_1', CANDIDATE);
      await flush();

      expect(mockEmail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'candidate@example.com',
          subject: 'Your interview results are ready',
          text: expect.stringContaining(
            'https://app.karworks.test/interview/sequential/seq_1',
          ),
        }),
      );
      delete process.env.FRONTEND_URL;
    });

    it('treats a live-coding score of 0 as completed, not pending', async () => {
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue(parentRow);
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, 85),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, 70),
        stageRow('iv_code', 'coding', InterviewCategory.LIVE_CODING, null),
      ]);
      mockCodingSubmissions.getInterviewCodingScore.mockResolvedValue(0);
      mockPrisma.sequentialInterview.update.mockResolvedValue({});

      const result = await service.findOne('seq_1', CANDIDATE);

      expect(result.status).toBe(SequentialInterviewStatus.COMPLETED);
      expect(result.stages.coding.score).toBe(0);
      expect(result.stages.coding.status).toBe(InterviewStatus.COMPLETED);
      expect(result.nextStage).toBeNull();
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

    it('completes a recruiter subset (HR + Technical) without waiting on an absent coding stage', async () => {
      // Coding stage was not configured → its id column is null.
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue({
        ...parentRow,
        stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
        codingInterviewId: null,
        jobId: 'job_1',
        clerkOrgId: 'org_a',
      });
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, 90),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, 80),
      ]);
      mockPrisma.sequentialInterview.update.mockResolvedValue({});

      const result = await service.findOne('seq_1', CANDIDATE);

      // Only the two configured stages gate completion.
      expect(result.configuredStages).toEqual([
        InterviewCategory.HR,
        InterviewCategory.TECHNICAL,
      ]);
      expect(result.status).toBe(SequentialInterviewStatus.COMPLETED);
      expect(result.nextStage).toBeNull();
      expect(result.combinedScore).toBe(85); // (90+80)/2
      expect(result.jobId).toBe('job_1');
      // Coding only queried CodingSubmission for present stages — never called.
      expect(
        mockCodingSubmissions.getInterviewCodingScore,
      ).not.toHaveBeenCalled();
    });
  });

  // ── createFromJob ────────────────────────────────────────────────────────────

  describe('createFromJob', () => {
    const job = {
      id: 'job_1',
      clerkOrgId: 'org_a',
      createdByUserId: 'user_recruiter',
      title: 'Backend Engineer',
      description: 'Build APIs.',
      seniority: InterviewDifficulty.SENIOR,
      stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
      discipline: null,
      specialization: null,
      codingLanguage: null,
      language: 'English',
      visibility: JobVisibility.PUBLIC,
      status: 'ACTIVE',
      expiresAt: null,
      companyName: null,
      scorecardTemplate: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('creates only the configured stages, tagged with job + org', async () => {
      mockJobs.assertJobApplicationAllowed.mockResolvedValue({
        job,
        invitation: null,
      });
      txClient.interview.create.mockImplementation(
        ({ data }: { data: { sequentialStage: string } }) =>
          Promise.resolve({
            id: `iv_${data.sequentialStage}`,
            ...data,
          }),
      );
      txClient.sequentialInterview.create.mockResolvedValue({
        ...parentRow,
        stages: job.stages,
        codingInterviewId: null,
        jobId: 'job_1',
        clerkOrgId: 'org_a',
      });
      txClient.interview.updateMany.mockResolvedValue({ count: 2 });
      mockPrisma.$transaction.mockImplementation(
        async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient),
      );
      // findOne response after creation.
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue({
        ...parentRow,
        stages: job.stages,
        codingInterviewId: null,
        jobId: 'job_1',
        clerkOrgId: 'org_a',
      });
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, null),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, null),
      ]);

      const result = await service.createFromJob(CANDIDATE, 'job_1');

      // Exactly two child interviews created (no coding stage).
      expect(txClient.interview.create).toHaveBeenCalledTimes(2);
      // Every child is tagged with the posting's org + job.
      for (const call of txClient.interview.create.mock.calls) {
        const data = (
          call[0] as { data: { jobId: string; clerkOrgId: string } }
        ).data;
        expect(data.jobId).toBe('job_1');
        expect(data.clerkOrgId).toBe('org_a');
      }
      expect(result.jobId).toBe('job_1');
      expect(mockJobs.markInvitationAccepted).not.toHaveBeenCalled();
    });

    it('marks a private invitation accepted after creating the flow', async () => {
      mockJobs.assertJobApplicationAllowed.mockResolvedValue({
        job: { ...job, visibility: JobVisibility.PRIVATE },
        invitation: { id: 'inv_1' },
      });
      txClient.interview.create.mockImplementation(
        ({ data }: { data: { sequentialStage: string } }) =>
          Promise.resolve({
            id: `iv_${data.sequentialStage}`,
            ...data,
          }),
      );
      txClient.sequentialInterview.create.mockResolvedValue({
        ...parentRow,
        stages: job.stages,
        codingInterviewId: null,
        jobId: 'job_1',
        clerkOrgId: 'org_a',
      });
      txClient.interview.updateMany.mockResolvedValue({ count: 2 });
      mockPrisma.$transaction.mockImplementation(
        async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient),
      );
      mockPrisma.sequentialInterview.findUnique.mockResolvedValue({
        ...parentRow,
        stages: job.stages,
        codingInterviewId: null,
        jobId: 'job_1',
        clerkOrgId: 'org_a',
      });
      mockPrisma.interview.findMany.mockResolvedValue([
        stageRow('iv_hr', 'hr', InterviewCategory.HR, null),
        stageRow('iv_tech', 'technical', InterviewCategory.TECHNICAL, null),
      ]);

      const result = await service.createFromJob(CANDIDATE, 'job_1');

      expect(mockJobs.markInvitationAccepted).toHaveBeenCalledWith(
        'inv_1',
        CANDIDATE,
        result.id,
      );
    });

    it('404s when the posting is missing', async () => {
      mockJobs.assertJobApplicationAllowed.mockRejectedValue(
        new NotFoundException('Job posting missing'),
      );
      await expect(service.createFromJob(CANDIDATE, 'missing')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('refuses a closed posting', async () => {
      mockJobs.assertJobApplicationAllowed.mockRejectedValue(
        new ForbiddenException('This job posting has expired or is closed'),
      );
      await expect(service.createFromJob(CANDIDATE, 'job_1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ── create ─────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('creates all three stages PENDING — HR is no longer auto-completed', async () => {
      txClient.interview.create.mockImplementation(
        ({ data }: { data: { sequentialStage: string } }) =>
          Promise.resolve({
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
        customInstructions: 'Use production examples.',
      });

      // The HR child is the first interview.create call.
      const hrData = (
        txClient.interview.create.mock.calls[0][0] as {
          data: {
            category: string;
            status: string;
            sequentialStage: string;
            customInstructions: string | null;
          };
        }
      ).data;
      expect(hrData).toMatchObject({
        category: InterviewCategory.HR,
        status: InterviewStatus.PENDING,
        sequentialStage: 'hr',
        customInstructions: 'Use production examples.',
      });

      expect(txClient.sequentialInterview.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          customInstructions: 'Use production examples.',
        }),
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
