import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InterviewsService } from './interviews.service';
import { PrismaService } from '../prisma/prisma.service';
import { ElevenlabsService } from '../elevenlabs/elevenlabs.service';
import { InterviewStatus } from '@prisma/client';
import type { Interview, InterviewEvaluation } from '@prisma/client';

// ---------------------------------------------------------------------------
// Mock the OpenAI SDK — we don't hit the network from unit tests
// ---------------------------------------------------------------------------

const mockCreateChatCompletion = jest.fn();
jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: mockCreateChatCompletion,
      },
    },
  }));
});
// The SDK is exported as a default export — support that too for `import OpenAI from 'openai'`.
jest.mock('openai', () => {
  const ctor = jest.fn().mockImplementation(() => ({
    chat: {
      completions: { create: mockCreateChatCompletion },
    },
  }));
  return { __esModule: true, default: ctor };
});

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const MOCK_INTERVIEW_ID = '550e8400-e29b-41d4-a716-446655440000';
const MOCK_JOB_ID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
const MOCK_CANDIDATE_ID = 'user_abc123';
const MOCK_CONVERSATION_ID = 'conv_01h8z0mfw6ekpv1q4p7q8xg3k9';

function makeMockInterview(overrides: Partial<Interview> = {}): Interview {
  return {
    id: MOCK_INTERVIEW_ID,
    candidateId: MOCK_CANDIDATE_ID,
    jobId: null,
    status: InterviewStatus.PENDING,
    transcript: null,
    videoUrl: null,
    createdAt: new Date('2026-04-15T10:00:00Z'),
    ...overrides,
  };
}

function makeMockEvaluation(
  overrides: Partial<InterviewEvaluation> = {},
): InterviewEvaluation {
  return {
    id: 'eval-uuid-1',
    interviewId: MOCK_INTERVIEW_ID,
    cvScore: 80,
    interviewScore: 70,
    overallScore: 74,
    pros: ['Clear communicator'],
    cons: ['Limited production debugging experience'],
    cvDiscrepancies: ['Claimed Redis expert, could not explain eviction policies'],
    hiddenStrengths: ['Strong ability to structure ambiguous problems'],
    detailedFeedback: 'Overall a promising candidate with some gaps...',
    createdAt: new Date('2026-04-16T12:00:00Z'),
    ...overrides,
  };
}

const SAMPLE_EVALUATOR_JSON = {
  cvScore: 80,
  interviewScore: 70,
  overallScore: 74,
  pros: ['Clear communicator'],
  cons: ['Limited production debugging experience'],
  cvDiscrepancies: ['Claimed Redis expert, could not explain eviction policies'],
  hiddenStrengths: ['Strong ability to structure ambiguous problems'],
  detailedFeedback: 'Overall a promising candidate with some gaps...',
};

// ---------------------------------------------------------------------------
// Service mocks
// ---------------------------------------------------------------------------

const mockPrismaService = {
  interview: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
  },
  interviewEvaluation: {
    create: jest.fn(),
    findUnique: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
  },
};

const mockElevenlabsService = {
  getSignedUrl: jest.fn(),
  getConversationTranscript: jest.fn(),
};

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('InterviewsService', () => {
  let service: InterviewsService;
  const ORIGINAL_ENV = process.env;

  beforeEach(async () => {
    process.env = { ...ORIGINAL_ENV, OPENAI_API_KEY: 'test-openai-key' };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterviewsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ElevenlabsService, useValue: mockElevenlabsService },
      ],
    }).compile();

    service = module.get<InterviewsService>(InterviewsService);
    jest.clearAllMocks();
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  // ── create ──────────────────────────────────────────────────────────────

  describe('create', () => {
    it('creates an interview and returns a DTO with the correct candidateId', async () => {
      const mockInterview = makeMockInterview();
      mockPrismaService.interview.create.mockResolvedValue(mockInterview);

      const result = await service.create(MOCK_CANDIDATE_ID, {});

      expect(result.id).toBe(MOCK_INTERVIEW_ID);
      expect(result.candidateId).toBe(MOCK_CANDIDATE_ID);
      expect(result.status).toBe(InterviewStatus.PENDING);
    });

    it('always passes status PENDING to prisma regardless of input', async () => {
      mockPrismaService.interview.create.mockResolvedValue(makeMockInterview());

      await service.create(MOCK_CANDIDATE_ID, {});

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: {
          candidateId: MOCK_CANDIDATE_ID,
          jobId: null,
          status: InterviewStatus.PENDING,
        },
      });
    });

    it('passes jobId when provided', async () => {
      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({ jobId: MOCK_JOB_ID }),
      );

      const result = await service.create(MOCK_CANDIDATE_ID, { jobId: MOCK_JOB_ID });

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: {
          candidateId: MOCK_CANDIDATE_ID,
          jobId: MOCK_JOB_ID,
          status: InterviewStatus.PENDING,
        },
      });
      expect(result.jobId).toBe(MOCK_JOB_ID);
    });

    it('candidateId comes from the service argument, NOT from dto', async () => {
      const attackerCandidateId = 'user_attacker';
      const spoofedDto = { jobId: undefined } as Record<string, unknown>;
      spoofedDto['candidateId'] = attackerCandidateId;

      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({ candidateId: MOCK_CANDIDATE_ID }),
      );

      await service.create(MOCK_CANDIDATE_ID, spoofedDto as { jobId?: string });

      const createCall = mockPrismaService.interview.create.mock.calls[0][0] as {
        data: { candidateId: string };
      };
      expect(createCall.data.candidateId).toBe(MOCK_CANDIDATE_ID);
      expect(createCall.data.candidateId).not.toBe(attackerCandidateId);
    });

    it('propagates Prisma errors', async () => {
      mockPrismaService.interview.create.mockRejectedValue(
        new Error('DB connection lost'),
      );

      await expect(service.create(MOCK_CANDIDATE_ID, {})).rejects.toThrow(
        'DB connection lost',
      );
    });
  });

  // ── listByCandidate ─────────────────────────────────────────────────────

  describe('listByCandidate', () => {
    it('returns interviews newest-first with evaluation summary fields', async () => {
      const evaluatedInterview = {
        ...makeMockInterview({ status: InterviewStatus.COMPLETED }),
        evaluation: makeMockEvaluation({ overallScore: 77, cvScore: 82, interviewScore: 74 }),
      };
      const pendingInterview = {
        ...makeMockInterview({ id: 'interview-2', status: InterviewStatus.PENDING }),
        evaluation: null,
      };
      mockPrismaService.interview.findMany.mockResolvedValue([
        evaluatedInterview,
        pendingInterview,
      ]);

      const result = await service.listByCandidate(MOCK_CANDIDATE_ID);

      expect(mockPrismaService.interview.findMany).toHaveBeenCalledWith({
        where: { candidateId: MOCK_CANDIDATE_ID },
        include: { evaluation: true },
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: MOCK_INTERVIEW_ID,
        status: InterviewStatus.COMPLETED,
        createdAt: evaluatedInterview.createdAt,
        hasEvaluation: true,
        overallScore: 77,
        cvScore: 82,
        interviewScore: 74,
      });
      expect(result[1].hasEvaluation).toBe(false);
      expect(result[1].overallScore).toBeNull();
    });

    it('returns an empty array when the candidate has no interviews', async () => {
      mockPrismaService.interview.findMany.mockResolvedValue([]);

      const result = await service.listByCandidate(MOCK_CANDIDATE_ID);

      expect(result).toEqual([]);
    });
  });

  // ── evaluate ────────────────────────────────────────────────────────────

  describe('evaluate', () => {
    const mockUserWithProfile = {
      id: MOCK_CANDIDATE_ID,
      targetRole: 'Senior Backend Engineer',
      experienceLevel: 'Mid',
      techStack: ['Node.js', 'NestJS'],
      bio: null,
      githubUrl: null,
      cvText: 'Resume raw text with skills',
      education: [],
      experiences: [],
      projects: [],
    };

    const sampleConversation = {
      conversation_id: MOCK_CONVERSATION_ID,
      agent_id: 'agent_test',
      transcript: [
        { role: 'agent', message: 'Tell me about yourself', time_in_call_secs: 0 },
        { role: 'user', message: 'I am a backend engineer...', time_in_call_secs: 3 },
      ],
    };

    function mockOpenAIReturns(json: unknown) {
      mockCreateChatCompletion.mockResolvedValue({
        choices: [{ message: { content: JSON.stringify(json) } }],
      });
    }

    it('runs the full pipeline and persists the evaluation', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: null,
      });
      mockElevenlabsService.getConversationTranscript.mockResolvedValue(sampleConversation);
      mockPrismaService.user.findUnique.mockResolvedValue(mockUserWithProfile);
      mockOpenAIReturns(SAMPLE_EVALUATOR_JSON);
      mockPrismaService.interviewEvaluation.create.mockResolvedValue(
        makeMockEvaluation(),
      );
      mockPrismaService.interview.update.mockResolvedValue(makeMockInterview());

      const result = await service.evaluate(
        MOCK_INTERVIEW_ID,
        MOCK_CONVERSATION_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(mockElevenlabsService.getConversationTranscript).toHaveBeenCalledWith(
        MOCK_CONVERSATION_ID,
      );
      expect(mockPrismaService.interviewEvaluation.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          interviewId: MOCK_INTERVIEW_ID,
          overallScore: 74,
        }),
      });
      expect(mockPrismaService.interview.update).toHaveBeenCalledWith({
        where: { id: MOCK_INTERVIEW_ID },
        data: { status: InterviewStatus.COMPLETED },
      });
      expect(result.overallScore).toBe(74);
      expect(result.pros).toContain('Clear communicator');
    });

    it('is idempotent — returns existing evaluation without hitting OpenAI', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: makeMockEvaluation(),
      });

      const result = await service.evaluate(
        MOCK_INTERVIEW_ID,
        MOCK_CONVERSATION_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(mockElevenlabsService.getConversationTranscript).not.toHaveBeenCalled();
      expect(mockCreateChatCompletion).not.toHaveBeenCalled();
      expect(result.id).toBe('eval-uuid-1');
    });

    it('throws NotFoundException when the interview does not exist', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(null);

      await expect(
        service.evaluate(MOCK_INTERVIEW_ID, MOCK_CONVERSATION_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when the interview belongs to another candidate', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({ candidateId: 'user_other' }),
        evaluation: null,
      });

      await expect(
        service.evaluate(MOCK_INTERVIEW_ID, MOCK_CONVERSATION_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws InternalServerErrorException when OPENAI_API_KEY is missing', async () => {
      delete process.env.OPENAI_API_KEY;
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: null,
      });
      mockElevenlabsService.getConversationTranscript.mockResolvedValue(sampleConversation);
      mockPrismaService.user.findUnique.mockResolvedValue(mockUserWithProfile);

      await expect(
        service.evaluate(MOCK_INTERVIEW_ID, MOCK_CONVERSATION_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('throws InternalServerErrorException when OpenAI returns empty content', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: null,
      });
      mockElevenlabsService.getConversationTranscript.mockResolvedValue(sampleConversation);
      mockPrismaService.user.findUnique.mockResolvedValue(mockUserWithProfile);
      mockCreateChatCompletion.mockResolvedValue({
        choices: [{ message: { content: null } }],
      });

      await expect(
        service.evaluate(MOCK_INTERVIEW_ID, MOCK_CONVERSATION_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // ── getEvaluation ───────────────────────────────────────────────────────

  describe('getEvaluation', () => {
    it('returns the persisted evaluation when one exists', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: makeMockEvaluation(),
      });

      const result = await service.getEvaluation(MOCK_INTERVIEW_ID, MOCK_CANDIDATE_ID);

      expect(result.id).toBe('eval-uuid-1');
      expect(result.overallScore).toBe(74);
    });

    it('throws NotFoundException when the interview does not exist', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(null);

      await expect(
        service.getEvaluation(MOCK_INTERVIEW_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when the interview belongs to another candidate', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({ candidateId: 'user_other' }),
        evaluation: makeMockEvaluation(),
      });

      await expect(
        service.getEvaluation(MOCK_INTERVIEW_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException when no evaluation exists yet', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: null,
      });

      await expect(
        service.getEvaluation(MOCK_INTERVIEW_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
