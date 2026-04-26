import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InterviewsService } from './interviews.service';
import { PrismaService } from '../prisma/prisma.service';
import { ElevenlabsService } from '../elevenlabs/elevenlabs.service';
import {
  Discipline,
  InterviewDifficulty,
  InterviewStatus,
  Specialization,
} from '@prisma/client';
import type { Interview, InterviewEvaluation } from '@prisma/client';

// ---------------------------------------------------------------------------
// Mock @google/generative-ai so these tests never touch the network and never
// need a real API key. The mock exposes a generateContent spy we can stub.
// ---------------------------------------------------------------------------

const mockGenerateContent = jest.fn();
jest.mock('@google/generative-ai', () => {
  const actual = jest.requireActual('@google/generative-ai');
  return {
    ...actual,
    GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
      getGenerativeModel: jest.fn().mockReturnValue({
        generateContent: mockGenerateContent,
      }),
    })),
  };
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
    discipline: Discipline.BACKEND,
    specialization: Specialization.GENERAL_BACKEND,
    difficulty: InterviewDifficulty.INTERMEDIATE,
    targetRoleOverride: null,
    seniorityOverride: null,
    techStackOverride: [],
    languageOverride: null,
    ...overrides,
  };
}

const BASE_CREATE_DTO = {
  discipline: Discipline.BACKEND,
  specialization: Specialization.GENERAL_BACKEND,
  difficulty: InterviewDifficulty.INTERMEDIATE,
} as const;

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
    cvDiscrepancies: [
      'Claimed Redis expert, could not explain eviction policies',
    ],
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
  cvDiscrepancies: [
    'Claimed Redis expert, could not explain eviction policies',
  ],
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
    process.env = { ...ORIGINAL_ENV, GOOGLE_GEMINI_API_KEY: 'test-gemini-key' };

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

      const result = await service.create(MOCK_CANDIDATE_ID, BASE_CREATE_DTO);

      expect(result.id).toBe(MOCK_INTERVIEW_ID);
      expect(result.candidateId).toBe(MOCK_CANDIDATE_ID);
      expect(result.status).toBe(InterviewStatus.PENDING);
    });

    it('always passes status PENDING to prisma regardless of input', async () => {
      mockPrismaService.interview.create.mockResolvedValue(makeMockInterview());

      await service.create(MOCK_CANDIDATE_ID, BASE_CREATE_DTO);

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: {
          candidateId: MOCK_CANDIDATE_ID,
          jobId: null,
          status: InterviewStatus.PENDING,
          discipline: Discipline.BACKEND,
          specialization: Specialization.GENERAL_BACKEND,
          difficulty: InterviewDifficulty.INTERMEDIATE,
          targetRoleOverride: null,
          seniorityOverride: null,
          techStackOverride: [],
          languageOverride: null,
        },
      });
    });

    it('persists discipline, specialization and difficulty exactly as supplied', async () => {
      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({
          discipline: Discipline.BACKEND,
          specialization: Specialization.JAVA_SPRING,
          difficulty: InterviewDifficulty.ADVANCED,
        }),
      );

      const result = await service.create(MOCK_CANDIDATE_ID, {
        discipline: Discipline.BACKEND,
        specialization: Specialization.JAVA_SPRING,
        difficulty: InterviewDifficulty.ADVANCED,
      });

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          discipline: Discipline.BACKEND,
          specialization: Specialization.JAVA_SPRING,
          difficulty: InterviewDifficulty.ADVANCED,
        }),
      });
      expect(result.discipline).toBe(Discipline.BACKEND);
      expect(result.specialization).toBe(Specialization.JAVA_SPRING);
      expect(result.difficulty).toBe(InterviewDifficulty.ADVANCED);
    });

    it('passes jobId when provided', async () => {
      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({ jobId: MOCK_JOB_ID }),
      );

      const result = await service.create(MOCK_CANDIDATE_ID, {
        ...BASE_CREATE_DTO,
        jobId: MOCK_JOB_ID,
      });

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: {
          candidateId: MOCK_CANDIDATE_ID,
          jobId: MOCK_JOB_ID,
          status: InterviewStatus.PENDING,
          discipline: Discipline.BACKEND,
          specialization: Specialization.GENERAL_BACKEND,
          difficulty: InterviewDifficulty.INTERMEDIATE,
          targetRoleOverride: null,
          seniorityOverride: null,
          techStackOverride: [],
          languageOverride: null,
        },
      });
      expect(result.jobId).toBe(MOCK_JOB_ID);
    });

    it('persists per-interview overrides when supplied', async () => {
      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({
          targetRoleOverride: 'Staff Backend Engineer',
          seniorityOverride: 'Staff',
          techStackOverride: ['TypeScript', 'NestJS'],
          languageOverride: 'Turkish',
        }),
      );

      const result = await service.create(MOCK_CANDIDATE_ID, {
        ...BASE_CREATE_DTO,
        targetRoleOverride: 'Staff Backend Engineer',
        seniorityOverride: 'Staff',
        techStackOverride: ['TypeScript', 'NestJS'],
        languageOverride: 'Turkish',
      });

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          targetRoleOverride: 'Staff Backend Engineer',
          seniorityOverride: 'Staff',
          techStackOverride: ['TypeScript', 'NestJS'],
          languageOverride: 'Turkish',
        }),
      });
      expect(result.targetRoleOverride).toBe('Staff Backend Engineer');
      expect(result.languageOverride).toBe('Turkish');
      expect(result.techStackOverride).toEqual(['TypeScript', 'NestJS']);
    });

    it('candidateId comes from the service argument, NOT from dto', async () => {
      const attackerCandidateId = 'user_attacker';
      const spoofedDto = { ...BASE_CREATE_DTO } as Record<string, unknown>;
      spoofedDto['candidateId'] = attackerCandidateId;

      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({ candidateId: MOCK_CANDIDATE_ID }),
      );

      await service.create(
        MOCK_CANDIDATE_ID,
        spoofedDto as unknown as typeof BASE_CREATE_DTO & { jobId?: string },
      );

      const createCall = mockPrismaService.interview.create.mock
        .calls[0][0] as {
        data: { candidateId: string };
      };
      expect(createCall.data.candidateId).toBe(MOCK_CANDIDATE_ID);
      expect(createCall.data.candidateId).not.toBe(attackerCandidateId);
    });

    it('propagates Prisma errors', async () => {
      mockPrismaService.interview.create.mockRejectedValue(
        new Error('DB connection lost'),
      );

      await expect(
        service.create(MOCK_CANDIDATE_ID, BASE_CREATE_DTO),
      ).rejects.toThrow('DB connection lost');
    });
  });

  // ── findOne ─────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('returns the interview with discipline + specialization + difficulty when owned by the caller', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(
        makeMockInterview({
          discipline: Discipline.FRONTEND,
          specialization: Specialization.REACT,
          difficulty: InterviewDifficulty.ADVANCED,
        }),
      );

      const result = await service.findOne(
        MOCK_INTERVIEW_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(result.id).toBe(MOCK_INTERVIEW_ID);
      expect(result.discipline).toBe(Discipline.FRONTEND);
      expect(result.specialization).toBe(Specialization.REACT);
      expect(result.difficulty).toBe(InterviewDifficulty.ADVANCED);
    });

    it('throws NotFoundException when the interview does not exist', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(null);

      await expect(
        service.findOne(MOCK_INTERVIEW_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when the interview belongs to another candidate', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(
        makeMockInterview({ candidateId: 'user_other' }),
      );

      await expect(
        service.findOne(MOCK_INTERVIEW_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ── listByCandidate ─────────────────────────────────────────────────────

  describe('listByCandidate', () => {
    it('returns interviews newest-first with evaluation summary fields', async () => {
      const evaluatedInterview = {
        ...makeMockInterview({ status: InterviewStatus.COMPLETED }),
        evaluation: makeMockEvaluation({
          overallScore: 77,
          cvScore: 82,
          interviewScore: 74,
        }),
      };
      const pendingInterview = {
        ...makeMockInterview({
          id: 'interview-2',
          status: InterviewStatus.PENDING,
        }),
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
        discipline: Discipline.BACKEND,
        specialization: Specialization.GENERAL_BACKEND,
        difficulty: InterviewDifficulty.INTERMEDIATE,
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
        {
          role: 'agent',
          message: 'Tell me about yourself',
          time_in_call_secs: 0,
        },
        {
          role: 'user',
          message: 'I am a backend engineer...',
          time_in_call_secs: 3,
        },
      ],
    };

    function mockGeminiReturns(json: unknown) {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => JSON.stringify(json) },
      });
    }

    it('runs the full pipeline and persists the evaluation', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: null,
      });
      mockElevenlabsService.getConversationTranscript.mockResolvedValue(
        sampleConversation,
      );
      mockPrismaService.user.findUnique.mockResolvedValue(mockUserWithProfile);
      mockGeminiReturns(SAMPLE_EVALUATOR_JSON);
      mockPrismaService.interviewEvaluation.create.mockResolvedValue(
        makeMockEvaluation(),
      );
      mockPrismaService.interview.update.mockResolvedValue(makeMockInterview());

      const result = await service.evaluate(
        MOCK_INTERVIEW_ID,
        MOCK_CONVERSATION_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(
        mockElevenlabsService.getConversationTranscript,
      ).toHaveBeenCalledWith(MOCK_CONVERSATION_ID);
      expect(mockPrismaService.interviewEvaluation.create).toHaveBeenCalledWith(
        {
          data: expect.objectContaining({
            interviewId: MOCK_INTERVIEW_ID,
            overallScore: 74,
          }),
        },
      );
      expect(mockPrismaService.interview.update).toHaveBeenCalledWith({
        where: { id: MOCK_INTERVIEW_ID },
        data: { status: InterviewStatus.COMPLETED },
      });
      expect(result.overallScore).toBe(74);
      expect(result.pros).toContain('Clear communicator');
    });

    it('is idempotent — returns existing evaluation without hitting Gemini', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: makeMockEvaluation(),
      });

      const result = await service.evaluate(
        MOCK_INTERVIEW_ID,
        MOCK_CONVERSATION_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(
        mockElevenlabsService.getConversationTranscript,
      ).not.toHaveBeenCalled();
      expect(mockGenerateContent).not.toHaveBeenCalled();
      expect(result.id).toBe('eval-uuid-1');
    });

    it('throws NotFoundException when the interview does not exist', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(null);

      await expect(
        service.evaluate(
          MOCK_INTERVIEW_ID,
          MOCK_CONVERSATION_ID,
          MOCK_CANDIDATE_ID,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when the interview belongs to another candidate', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({ candidateId: 'user_other' }),
        evaluation: null,
      });

      await expect(
        service.evaluate(
          MOCK_INTERVIEW_ID,
          MOCK_CONVERSATION_ID,
          MOCK_CANDIDATE_ID,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws InternalServerErrorException when GOOGLE_GEMINI_API_KEY is missing', async () => {
      // Rebuild the service WITHOUT a key so the constructor leaves
      // evaluatorModel = null (it's captured at instantiation).
      delete process.env.GOOGLE_GEMINI_API_KEY;
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          InterviewsService,
          { provide: PrismaService, useValue: mockPrismaService },
          { provide: ElevenlabsService, useValue: mockElevenlabsService },
        ],
      }).compile();
      const unconfiguredService =
        module.get<InterviewsService>(InterviewsService);

      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: null,
      });
      mockElevenlabsService.getConversationTranscript.mockResolvedValue(
        sampleConversation,
      );
      mockPrismaService.user.findUnique.mockResolvedValue(mockUserWithProfile);

      await expect(
        unconfiguredService.evaluate(
          MOCK_INTERVIEW_ID,
          MOCK_CONVERSATION_ID,
          MOCK_CANDIDATE_ID,
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('throws InternalServerErrorException when Gemini returns empty content', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: null,
      });
      mockElevenlabsService.getConversationTranscript.mockResolvedValue(
        sampleConversation,
      );
      mockPrismaService.user.findUnique.mockResolvedValue(mockUserWithProfile);
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '' },
      });

      await expect(
        service.evaluate(
          MOCK_INTERVIEW_ID,
          MOCK_CONVERSATION_ID,
          MOCK_CANDIDATE_ID,
        ),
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

      const result = await service.getEvaluation(
        MOCK_INTERVIEW_ID,
        MOCK_CANDIDATE_ID,
      );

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

  // ── findPublic ──────────────────────────────────────────────────────────

  describe('findPublic', () => {
    it('returns the strict whitelist when an evaluation exists', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: makeMockEvaluation(),
      });

      const result = await service.findPublic(MOCK_INTERVIEW_ID);

      expect(result).toEqual({
        id: MOCK_INTERVIEW_ID,
        overallScore: 74,
        cvScore: 80,
        interviewScore: 70,
        discipline: Discipline.BACKEND,
        specialization: Specialization.GENERAL_BACKEND,
        difficulty: InterviewDifficulty.INTERMEDIATE,
        evaluatedAt: new Date('2026-04-16T12:00:00Z'),
      });
    });

    it('never leaks private fields like detailedFeedback or transcript', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: makeMockEvaluation(),
      });

      const result = await service.findPublic(MOCK_INTERVIEW_ID);

      expect(result).not.toHaveProperty('detailedFeedback');
      expect(result).not.toHaveProperty('cons');
      expect(result).not.toHaveProperty('cvDiscrepancies');
      expect(result).not.toHaveProperty('candidateId');
    });

    it('throws NotFoundException when the interview does not exist', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(null);

      await expect(service.findPublic(MOCK_INTERVIEW_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws NotFoundException when no evaluation has been published yet', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: null,
      });

      await expect(service.findPublic(MOCK_INTERVIEW_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
