import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import {
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  JobPosting,
} from '@prisma/client';
import { mock, mockDeep, mockReset } from 'jest-mock-extended';
import { JobsService } from './jobs.service';
import { PrismaService } from '../prisma/prisma.service';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';

const ORG_A = 'org_aaa';
const ORG_B = 'org_bbb';
const RECRUITER = 'user_recruiter_1';

// Typed deep mock: every prisma.<model>.<method> is a typed jest mock, so
// reading `.mock.calls[…]` and stubbing `.mockResolvedValue(…)` is type-safe.
const prisma = mockDeep<PrismaService>();
const coding = mock<CodingSubmissionService>();

function makeJob(overrides: Partial<JobPosting> = {}): JobPosting {
  return {
    id: 'job_1',
    clerkOrgId: ORG_A,
    createdByUserId: RECRUITER,
    title: 'Senior Frontend Engineer',
    description: 'Build the product UI.',
    seniority: InterviewDifficulty.SENIOR,
    stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
    discipline: null,
    specialization: null,
    codingLanguage: null,
    language: 'English',
    status: 'ACTIVE',
    createdAt: new Date('2026-05-22T00:00:00Z'),
    updatedAt: new Date('2026-05-22T00:00:00Z'),
    ...overrides,
  };
}

describe('JobsService', () => {
  let service: JobsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobsService,
        { provide: PrismaService, useValue: prisma },
        { provide: CodingSubmissionService, useValue: coding },
      ],
    }).compile();
    service = module.get(JobsService);
    coding.getInterviewCodingScores.mockResolvedValue(new Map());
  });

  afterEach(() => {
    mockReset(prisma);
    mockReset(coding);
  });

  describe('create', () => {
    it('persists the posting with org + author from the session, not the body', async () => {
      const job = makeJob();
      prisma.jobPosting.create.mockResolvedValue(job);

      const result = await service.create(ORG_A, RECRUITER, {
        title: '  Senior Frontend Engineer  ',
        description: '  Build the product UI.  ',
        seniority: InterviewDifficulty.SENIOR,
        stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
        language: 'English',
      });

      const data = prisma.jobPosting.create.mock.calls[0][0].data;
      expect(data.clerkOrgId).toBe(ORG_A);
      expect(data.createdByUserId).toBe(RECRUITER);
      expect(data.title).toBe('Senior Frontend Engineer'); // trimmed
      expect(data.description).toBe('Build the product UI.'); // trimmed
      expect(data.status).toBe('ACTIVE');
      expect(result.id).toBe('job_1');
    });
  });

  describe('findAllForOrg', () => {
    it('scopes the query to the caller org', async () => {
      prisma.jobPosting.findMany.mockResolvedValue([makeJob()]);
      await service.findAllForOrg(ORG_A);
      expect(prisma.jobPosting.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { clerkOrgId: ORG_A } }),
      );
    });
  });

  describe('findOneForOrg', () => {
    it('returns the posting when it belongs to the org', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      const result = await service.findOneForOrg('job_1', ORG_A);
      expect(result.id).toBe('job_1');
    });

    it('404s when the posting belongs to another org (no cross-tenant leak)', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(
        makeJob({ clerkOrgId: ORG_B }),
      );
      await expect(service.findOneForOrg('job_1', ORG_A)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('404s when the posting does not exist', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(null);
      await expect(service.findOneForOrg('missing', ORG_A)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('applies only provided fields and rejects cross-tenant edits', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(
        makeJob({ clerkOrgId: ORG_B }),
      );
      await expect(
        service.update('job_1', ORG_A, { status: 'CLOSED' }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.jobPosting.update).not.toHaveBeenCalled();
    });

    it('updates the status when owned', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      prisma.jobPosting.update.mockResolvedValue(makeJob({ status: 'CLOSED' }));
      const result = await service.update('job_1', ORG_A, { status: 'CLOSED' });
      expect(prisma.jobPosting.update.mock.calls[0][0].data).toEqual({
        status: 'CLOSED',
      });
      expect(result.status).toBe('CLOSED');
    });
  });

  describe('remove', () => {
    it('refuses to delete another org posting', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(
        makeJob({ clerkOrgId: ORG_B }),
      );
      await expect(service.remove('job_1', ORG_A)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.jobPosting.delete).not.toHaveBeenCalled();
    });

    it('deletes an owned posting', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      prisma.jobPosting.delete.mockResolvedValue(makeJob());
      await service.remove('job_1', ORG_A);
      expect(prisma.jobPosting.delete).toHaveBeenCalledWith({
        where: { id: 'job_1' },
      });
    });
  });

  describe('findPublic', () => {
    it('returns the candidate-safe projection with open=true for ACTIVE', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(makeJob());
      const result = await service.findPublic('job_1');
      expect(result).toEqual({
        id: 'job_1',
        title: 'Senior Frontend Engineer',
        description: 'Build the product UI.',
        seniority: InterviewDifficulty.SENIOR,
        stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
        language: 'English',
        codingLanguage: null,
        open: true,
      });
      // No tenant/author fields leak through the public projection.
      expect(result).not.toHaveProperty('clerkOrgId');
      expect(result).not.toHaveProperty('createdByUserId');
    });

    it('marks open=false for a CLOSED posting', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(
        makeJob({ status: 'CLOSED' }),
      );
      const result = await service.findPublic('job_1');
      expect(result.open).toBe(false);
    });

    it('404s for a missing posting', async () => {
      prisma.jobPosting.findUnique.mockResolvedValue(null);
      await expect(service.findPublic('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('listRecruiterCandidates', () => {
    it('returns org-scoped leaderboard rows sorted by score', async () => {
      prisma.sequentialInterview.findMany.mockResolvedValue([
        makeFlow({
          id: 'seq_low',
          candidateId: 'user_low',
          candidate: {
            id: 'user_low',
            email: 'low@example.com',
            targetRole: 'Frontend Engineer',
          },
        }),
        makeFlow({
          id: 'seq_high',
          candidateId: 'user_high',
          candidate: {
            id: 'user_high',
            email: 'high@example.com',
            targetRole: 'Frontend Engineer',
          },
        }),
      ]);
      prisma.interview.findMany.mockResolvedValue([
        makeInterview({
          id: 'int_low',
          sequentialInterviewId: 'seq_low',
          evaluation: { overallScore: 61, skillRatings: [] },
        }),
        makeInterview({
          id: 'int_high',
          sequentialInterviewId: 'seq_high',
          evaluation: { overallScore: 84, skillRatings: [] },
        }),
      ]);

      const result = await service.listRecruiterCandidates(ORG_A, 'job_1');

      expect(prisma.sequentialInterview.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { clerkOrgId: ORG_A, jobId: 'job_1' },
        }),
      );
      expect(result.map((row) => row.sequentialInterviewId)).toEqual([
        'seq_high',
        'seq_low',
      ]);
      expect(result[0].overallScore).toBe(84);
    });
  });

  describe('compareCandidateRadars', () => {
    it('returns normalized radar axes for selected candidates', async () => {
      prisma.sequentialInterview.findMany.mockResolvedValue([
        makeFlow({ id: 'seq_1', candidateId: 'user_1' }),
        makeFlow({ id: 'seq_2', candidateId: 'user_2' }),
      ]);
      prisma.interview.findMany.mockResolvedValue([
        makeInterview({
          sequentialInterviewId: 'seq_1',
          evaluation: {
            overallScore: 80,
            skillRatings: [
              { skill: 'Communication', score: 70 },
              { skill: 'Ownership', score: 90 },
            ],
          },
        }),
        makeInterview({
          sequentialInterviewId: 'seq_2',
          evaluation: {
            overallScore: 75,
            skillRatings: [{ skill: 'Communication', score: 60 }],
          },
        }),
      ]);

      const result = await service.compareCandidateRadars(ORG_A, [
        'seq_1',
        'seq_2',
      ]);

      expect(result.skills).toEqual(['Communication', 'Ownership']);
      expect(result.candidates[0].axes).toEqual([
        { skill: 'Communication', score: 70 },
        { skill: 'Ownership', score: 90 },
      ]);
      expect(result.candidates[1].axes).toEqual([
        { skill: 'Communication', score: 60 },
        { skill: 'Ownership', score: 0 },
      ]);
    });

    it('404s when any selected flow is outside the org', async () => {
      prisma.sequentialInterview.findMany.mockResolvedValue([
        makeFlow({ id: 'seq_1' }),
      ]);

      await expect(
        service.compareCandidateRadars(ORG_A, ['seq_1', 'seq_missing']),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getCandidateDetail', () => {
    it('returns per-stage scorecards with pros/cons/feedback for the owning org', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(makeFlow());
      prisma.interview.findMany.mockResolvedValue([
        makeInterview({
          id: 'int_tech',
          sequentialInterviewId: 'seq_1',
          category: InterviewCategory.TECHNICAL,
          evaluation: {
            overallScore: 80,
            pros: ['Strong fundamentals'],
            cons: ['Shallow on scaling'],
            detailedFeedback: 'Solid mid-level showing.',
            skillRatings: [{ skill: 'Communication', score: 78 }],
          },
        }),
      ]);

      const result = await service.getCandidateDetail(ORG_A, 'seq_1');

      expect(result.sequentialInterviewId).toBe('seq_1');
      expect(result.overallScore).toBe(80);
      expect(result.stages).toHaveLength(1);
      expect(result.stages[0]).toMatchObject({
        category: InterviewCategory.TECHNICAL,
        score: 80,
        pros: ['Strong fundamentals'],
        cons: ['Shallow on scaling'],
        detailedFeedback: 'Solid mid-level showing.',
        skillRatings: [{ skill: 'Communication', score: 78 }],
      });
    });

    it('shows a zero-score live coding stage as completed in the detail view', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(makeFlow());
      prisma.interview.findMany.mockResolvedValue([
        makeInterview({
          id: 'int_code',
          sequentialInterviewId: 'seq_1',
          category: InterviewCategory.LIVE_CODING,
          status: InterviewStatus.PENDING,
          sequentialStage: 'coding',
        }),
      ]);
      coding.getInterviewCodingScores.mockResolvedValue(
        new Map([['int_code', 0]]),
      );
      prisma.codingSubmission.findMany.mockResolvedValue([]);

      const result = await service.getCandidateDetail(ORG_A, 'seq_1');

      expect(result.stages[0]).toMatchObject({
        category: InterviewCategory.LIVE_CODING,
        score: 0,
        status: InterviewStatus.COMPLETED,
      });
    });

    it('404s when the flow belongs to another org (no cross-tenant leak)', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(
        makeFlow({ clerkOrgId: ORG_B }),
      );
      await expect(service.getCandidateDetail(ORG_A, 'seq_1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('404s when the flow does not exist', async () => {
      prisma.sequentialInterview.findUnique.mockResolvedValue(null);
      await expect(
        service.getCandidateDetail(ORG_A, 'missing'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});

function makeFlow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'seq_1',
    candidateId: 'user_1',
    status: 'IN_PROGRESS',
    stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
    hrInterviewId: 'int_hr',
    technicalInterviewId: 'int_tech',
    codingInterviewId: null,
    jobId: 'job_1',
    clerkOrgId: ORG_A,
    targetJobDescription: 'Build UI.',
    difficulty: InterviewDifficulty.SENIOR,
    codingLanguage: null,
    createdAt: new Date('2026-05-22T00:00:00Z'),
    completedAt: null,
    candidate: {
      id: 'user_1',
      email: 'candidate@example.com',
      targetRole: 'Frontend Engineer',
    },
    job: { id: 'job_1', title: 'Senior Frontend Engineer' },
    ...overrides,
  };
}

function makeInterview(overrides: Record<string, unknown> = {}) {
  return {
    id: 'int_1',
    candidateId: 'user_1',
    jobId: 'job_1',
    clerkOrgId: ORG_A,
    status: 'COMPLETED',
    transcript: null,
    videoUrl: null,
    createdAt: new Date('2026-05-22T00:00:00Z'),
    category: InterviewCategory.TECHNICAL,
    discipline: null,
    specialization: null,
    difficulty: InterviewDifficulty.SENIOR,
    targetRoleOverride: null,
    seniorityOverride: null,
    techStackOverride: [],
    languageOverride: null,
    practiceQuestion: null,
    practiceQuestionSourceInterviewId: null,
    dailyChallengeDate: null,
    conversationId: null,
    selectedProblemIds: [],
    targetJobDescription: null,
    generatedPlan: null,
    sequentialInterviewId: 'seq_1',
    sequentialStage: 'technical',
    evaluation: null,
    ...overrides,
  };
}
