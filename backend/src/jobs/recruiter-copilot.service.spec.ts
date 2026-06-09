import { Test, TestingModule } from '@nestjs/testing';
import {
  CandidatePipelineStatus,
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  SequentialInterviewStatus,
} from '@prisma/client';
import { mock, mockDeep, mockReset } from 'jest-mock-extended';
import { RecruiterCopilotService } from './recruiter-copilot.service';
import { JobsService } from './jobs.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreditsService } from '../credits/credits.service';
import { RecruiterCandidateDetailDto } from './dto/recruiter-candidate-detail.dto';
import { RecruiterCandidateRowDto } from './dto/recruiter-candidate-response.dto';

const ORG = 'org_1';
const ACTOR = 'user_recruiter';
const FLOW = '11111111-1111-4111-8111-111111111111';
const JOB = '22222222-2222-4222-8222-222222222222';

const prisma = mockDeep<PrismaService>();
const jobs = mock<JobsService>();
const audit = mock<AuditService>();
const credits = mock<CreditsService>();

describe('RecruiterCopilotService', () => {
  let service: RecruiterCopilotService;
  const originalKey = process.env.GOOGLE_GEMINI_API_KEY;

  beforeEach(async () => {
    delete process.env.GOOGLE_GEMINI_API_KEY;
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecruiterCopilotService,
        { provide: PrismaService, useValue: prisma },
        { provide: JobsService, useValue: jobs },
        { provide: AuditService, useValue: audit },
        { provide: CreditsService, useValue: credits },
      ],
    }).compile();
    service = module.get(RecruiterCopilotService);
    audit.record.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (originalKey) {
      process.env.GOOGLE_GEMINI_API_KEY = originalKey;
    } else {
      delete process.env.GOOGLE_GEMINI_API_KEY;
    }
    mockReset(prisma);
    mockReset(jobs);
    mockReset(audit);
  });

  it('returns a cached candidate summary without re-calling the detail read', async () => {
    prisma.sequentialInterview.findUnique.mockResolvedValue({
      id: FLOW,
      clerkOrgId: ORG,
      copilotSummary: {
        summary: 'Cached summary',
        strengths: ['Strong API reasoning'],
        risks: ['Needs deeper scaling detail'],
        recommendation: 'Review with the hiring panel.',
        fallback: false,
      },
      copilotSummaryAt: new Date('2026-05-31T08:00:00Z'),
    });

    const result = await service.summarizeCandidate(ORG, ACTOR, FLOW);

    expect(result.summary).toBe('Cached summary');
    expect(result.fallback).toBe(false);
    expect(jobs.getCandidateDetail).not.toHaveBeenCalled();
    expect(prisma.sequentialInterview.update).not.toHaveBeenCalled();
  });

  it('falls back deterministically, persists, and audits when Gemini is unavailable', async () => {
    prisma.sequentialInterview.findUnique.mockResolvedValue({
      id: FLOW,
      clerkOrgId: ORG,
      copilotSummary: null,
      copilotSummaryAt: null,
    });
    jobs.getCandidateDetail.mockResolvedValue(makeDetail());
    prisma.sequentialInterview.update.mockResolvedValue({ id: FLOW } as never);

    const result = await service.summarizeCandidate(ORG, ACTOR, FLOW, true);

    expect(result.fallback).toBe(true);
    expect(result.summary).toContain('84/100');
    expect(prisma.sequentialInterview.update).toHaveBeenCalledWith({
      where: { id: FLOW },
      data: expect.objectContaining({
        copilotSummary: expect.objectContaining({ fallback: true }),
        copilotSummaryAt: expect.any(Date),
      }),
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'copilot.candidate.summarize',
        targetId: FLOW,
      }),
    );
  });

  it('parses Gemini candidate JSON when a model is available', async () => {
    prisma.sequentialInterview.findUnique.mockResolvedValue({
      id: FLOW,
      clerkOrgId: ORG,
      copilotSummary: null,
      copilotSummaryAt: null,
    });
    jobs.getCandidateDetail.mockResolvedValue(makeDetail());
    prisma.sequentialInterview.update.mockResolvedValue({ id: FLOW } as never);
    Object.defineProperty(service, 'candidateModel', {
      value: {
        generateContent: jest.fn().mockResolvedValue({
          response: {
            text: () =>
              JSON.stringify({
                summary: 'AI summary',
                strengths: ['Evidence-backed delivery'],
                risks: ['One weak coding signal'],
                recommendation: 'Shortlist for panel review.',
              }),
          },
        }),
      },
    });

    const result = await service.summarizeCandidate(ORG, ACTOR, FLOW, true);

    expect(result).toMatchObject({
      summary: 'AI summary',
      fallback: false,
      recommendation: 'Shortlist for panel review.',
    });
  });

  it('shortlists candidates with deterministic score-order fallback', async () => {
    jobs.findOneForOrg.mockResolvedValue({ id: JOB } as never);
    jobs.listRecruiterCandidates.mockResolvedValue([
      makeRow('low', 60),
      makeRow('high', 91),
      makeRow('incomplete', null),
    ]);

    const result = await service.shortlistForJob(ORG, ACTOR, JOB, 2);

    expect(result.fallback).toBe(true);
    expect(result.ranked.map((row) => row.sequentialInterviewId)).toEqual([
      'high',
      'low',
    ]);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'copilot.job.shortlist',
        targetId: JOB,
      }),
    );
  });

  it('filters malformed Gemini shortlist ids back to known org rows', async () => {
    jobs.findOneForOrg.mockResolvedValue({ id: JOB } as never);
    jobs.listRecruiterCandidates.mockResolvedValue([
      makeRow('known', 88),
      makeRow('second', 80),
    ]);
    Object.defineProperty(service, 'shortlistModel', {
      value: {
        generateContent: jest.fn().mockResolvedValue({
          response: {
            text: () =>
              JSON.stringify({
                note: 'AI ranked candidates.',
                ranked: [
                  {
                    sequentialInterviewId: 'unknown',
                    candidateLabel: 'Unknown',
                    rationale: 'Should be filtered.',
                  },
                  {
                    sequentialInterviewId: 'known',
                    candidateLabel: 'Known Candidate',
                    rationale: 'Strong completed evidence.',
                  },
                ],
              }),
          },
        }),
      },
    });

    const result = await service.shortlistForJob(ORG, ACTOR, JOB, 5);

    expect(result.fallback).toBe(false);
    expect(result.ranked).toEqual([
      expect.objectContaining({
        sequentialInterviewId: 'known',
        rank: 1,
        overallScore: 88,
      }),
    ]);
  });
});

function makeDetail(): RecruiterCandidateDetailDto {
  return {
    sequentialInterviewId: FLOW,
    candidateId: 'user_candidate',
    candidateLabel: 'Ada Candidate',
    candidateEmail: 'ada@example.com',
    targetRole: 'Senior Frontend Engineer',
    jobId: JOB,
    jobTitle: 'Senior Frontend Engineer',
    status: SequentialInterviewStatus.COMPLETED,
    difficulty: InterviewDifficulty.SENIOR,
    overallScore: 84,
    pipelineStatus: CandidatePipelineStatus.NEW,
    note: null,
    startedAt: new Date('2026-05-31T07:00:00Z'),
    completedAt: new Date('2026-05-31T08:00:00Z'),
    stages: [
      {
        category: InterviewCategory.TECHNICAL,
        status: InterviewStatus.COMPLETED,
        interviewId: 'int_tech',
        score: 84,
        pros: ['Strong API reasoning'],
        cons: ['Needs deeper scaling detail'],
        detailedFeedback: 'Good systems reasoning with a few gaps.',
        skillRatings: [{ skill: 'Architecture', score: 84 }],
        integrity: null,
      },
    ],
  };
}

function makeRow(
  sequentialInterviewId: string,
  overallScore: number | null,
): RecruiterCandidateRowDto {
  return {
    sequentialInterviewId,
    candidateId: `user_${sequentialInterviewId}`,
    candidateLabel: `${sequentialInterviewId} candidate`,
    candidateEmail: `${sequentialInterviewId}@example.com`,
    targetRole: 'Frontend Engineer',
    jobId: JOB,
    jobTitle: 'Frontend Engineer',
    status: SequentialInterviewStatus.COMPLETED,
    difficulty: InterviewDifficulty.SENIOR,
    overallScore,
    pipelineStatus: CandidatePipelineStatus.NEW,
    note: null,
    stages: [
      {
        category: InterviewCategory.TECHNICAL,
        status: InterviewStatus.COMPLETED,
        score: overallScore,
        interviewId: `int_${sequentialInterviewId}`,
      },
    ],
    startedAt: new Date('2026-05-31T07:00:00Z'),
    completedAt: new Date('2026-05-31T08:00:00Z'),
  };
}
