import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InterviewsService } from './interviews.service';
import { PlanGeneratorService } from './plan-generator.service';
import { PrismaService } from '../prisma/prisma.service';
import { ElevenlabsService } from '../elevenlabs/elevenlabs.service';
import { CodingProblemSelectorService } from '../coding-interview/coding-problem-selector.service';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';
import {
  Discipline,
  InterviewCategory,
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
    category: InterviewCategory.TECHNICAL,
    discipline: Discipline.BACKEND,
    specialization: Specialization.GENERAL_BACKEND,
    difficulty: InterviewDifficulty.MID,
    targetRoleOverride: null,
    seniorityOverride: null,
    techStackOverride: [],
    languageOverride: null,
    ...overrides,
  };
}

const BASE_CREATE_DTO = {
  category: InterviewCategory.TECHNICAL,
  discipline: Discipline.BACKEND,
  specialization: Specialization.GENERAL_BACKEND,
  difficulty: InterviewDifficulty.MID,
} as const;

// Per-question coaching feedback fixture used by both the persisted-row
// fixture and the simulated Gemini response, so the test asserts exactly
// what the service sees end-to-end.
const SAMPLE_QUESTION_FEEDBACK = [
  {
    question: 'Tell me about yourself',
    candidateAnswer: 'You introduced yourself as a backend engineer.',
    feedback:
      'Solid hook but lacked concrete impact or scale signals.',
    suggestedAnswer:
      'Lead with the role, then anchor it with one quantitative scale signal — RPS, team size, or revenue impact — before pivoting to the stack.',
    exampleToStandOut:
      'You could have referenced your AvukatJET migration to ground the story in a real outcome.',
    strength: 'adequate' as const,
  },
];

// Per-skill radar ratings fixture — shared by the persisted-row fixture
// and the simulated Gemini response so the test asserts the same shape
// the service sees end-to-end.
const SAMPLE_SKILL_RATINGS = [
  {
    skill: 'Technical Depth',
    score: 72,
    summary: 'You were solid but rarely went below the surface.',
  },
  {
    skill: 'Communication',
    score: 78,
    summary: 'You explained your reasoning clearly and at a good pace.',
  },
];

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
    questionFeedback:
      SAMPLE_QUESTION_FEEDBACK as unknown as InterviewEvaluation['questionFeedback'],
    skillRatings:
      SAMPLE_SKILL_RATINGS as unknown as InterviewEvaluation['skillRatings'],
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
  questionFeedback: SAMPLE_QUESTION_FEEDBACK,
  skillRatings: SAMPLE_SKILL_RATINGS,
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
  // The evaluation pipeline polls for a finalised transcript via
  // `waitForFinalTranscript` — the previous `getConversationTranscript` call
  // raced ElevenLabs and produced empty-transcript zero-score evaluations.
  waitForFinalTranscript: jest.fn(),
};

// PlanGeneratorService is only invoked when the picker explicitly calls
// `POST /interviews/:id/plan/generate`. The evaluation flow doesn't touch
// it, so the mock can be a no-op stub.
const mockPlanGeneratorService = {
  generatePlan: jest.fn(),
};

// CodingProblemSelectorService is only invoked when autoAssignCodingProblems
// runs for a LIVE_CODING interview. Default both methods to "fail" so the
// fallback path executes — keeps existing tests deterministic. Tests that
// exercise the Gemini path override these.
const mockCodingProblemSelectorService = {
  loadCatalog: jest.fn().mockResolvedValue([]),
  selectProblems: jest.fn(),
};

// CodingSubmissionService is consulted by listByCandidate for LIVE_CODING
// rows. Default to null (no score yet) so existing voice-only tests are
// unaffected; the LIVE_CODING-specific test can override.
const mockCodingSubmissionService = {
  getInterviewCodingScore: jest.fn().mockResolvedValue(null),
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
        {
          provide: PlanGeneratorService,
          useValue: mockPlanGeneratorService,
        },
        {
          provide: CodingProblemSelectorService,
          useValue: mockCodingProblemSelectorService,
        },
        {
          provide: CodingSubmissionService,
          useValue: mockCodingSubmissionService,
        },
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
          category: InterviewCategory.TECHNICAL,
          discipline: Discipline.BACKEND,
          specialization: Specialization.GENERAL_BACKEND,
          difficulty: InterviewDifficulty.MID,
          targetRoleOverride: null,
          seniorityOverride: null,
          techStackOverride: [],
          languageOverride: null,
          // JD field added in the entry-flow redesign — null when the
          // candidate did not paste a description.
          targetJobDescription: null,
        },
      });
    });

    it('persists discipline, specialization and difficulty exactly as supplied', async () => {
      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({
          discipline: Discipline.BACKEND,
          specialization: Specialization.JAVA_SPRING,
          difficulty: InterviewDifficulty.SENIOR,
        }),
      );

      const result = await service.create(MOCK_CANDIDATE_ID, {
        category: InterviewCategory.TECHNICAL,
        discipline: Discipline.BACKEND,
        specialization: Specialization.JAVA_SPRING,
        difficulty: InterviewDifficulty.SENIOR,
      });

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          discipline: Discipline.BACKEND,
          specialization: Specialization.JAVA_SPRING,
          difficulty: InterviewDifficulty.SENIOR,
        }),
      });
      expect(result.discipline).toBe(Discipline.BACKEND);
      expect(result.specialization).toBe(Specialization.JAVA_SPRING);
      expect(result.difficulty).toBe(InterviewDifficulty.SENIOR);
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
          category: InterviewCategory.TECHNICAL,
          discipline: Discipline.BACKEND,
          specialization: Specialization.GENERAL_BACKEND,
          difficulty: InterviewDifficulty.MID,
          targetRoleOverride: null,
          seniorityOverride: null,
          techStackOverride: [],
          languageOverride: null,
          targetJobDescription: null,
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

    it('nulls out discipline/specialization when category is LIVE_CODING', async () => {
      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({
          category: InterviewCategory.LIVE_CODING,
          discipline: null,
          specialization: null,
        }),
      );

      // Even if a (defensive) caller smuggled discipline/spec through the DTO
      // for a non-TECHNICAL category, the service must drop them — the
      // ValidateIf on the DTO already strips them in the happy path.
      await service.create(MOCK_CANDIDATE_ID, {
        category: InterviewCategory.LIVE_CODING,
        discipline: Discipline.BACKEND,
        specialization: Specialization.GENERAL_BACKEND,
        difficulty: InterviewDifficulty.MID,
      });

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          category: InterviewCategory.LIVE_CODING,
          discipline: null,
          specialization: null,
        }),
      });
    });

    it('nulls out discipline/specialization when category is HR', async () => {
      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({
          category: InterviewCategory.HR,
          discipline: null,
          specialization: null,
        }),
      );

      await service.create(MOCK_CANDIDATE_ID, {
        category: InterviewCategory.HR,
        difficulty: InterviewDifficulty.MID,
      });

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          category: InterviewCategory.HR,
          discipline: null,
          specialization: null,
        }),
      });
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
          difficulty: InterviewDifficulty.SENIOR,
        }),
      );

      const result = await service.findOne(
        MOCK_INTERVIEW_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(result.id).toBe(MOCK_INTERVIEW_ID);
      expect(result.discipline).toBe(Discipline.FRONTEND);
      expect(result.specialization).toBe(Specialization.REACT);
      expect(result.difficulty).toBe(InterviewDifficulty.SENIOR);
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
        category: InterviewCategory.TECHNICAL,
        discipline: Discipline.BACKEND,
        specialization: Specialization.GENERAL_BACKEND,
        difficulty: InterviewDifficulty.MID,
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
      mockElevenlabsService.waitForFinalTranscript.mockResolvedValue(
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
        mockElevenlabsService.waitForFinalTranscript,
      ).toHaveBeenCalledWith(MOCK_CONVERSATION_ID);
      expect(mockPrismaService.interviewEvaluation.create).toHaveBeenCalledWith(
        {
          data: expect.objectContaining({
            interviewId: MOCK_INTERVIEW_ID,
            overallScore: 74,
            questionFeedback: SAMPLE_QUESTION_FEEDBACK,
            skillRatings: SAMPLE_SKILL_RATINGS,
          }),
        },
      );
      expect(mockPrismaService.interview.update).toHaveBeenCalledWith({
        where: { id: MOCK_INTERVIEW_ID },
        // The same update also persists the ElevenLabs conversationId so
        // the replay page can pull transcript + audio later.
        data: {
          status: InterviewStatus.COMPLETED,
          conversationId: MOCK_CONVERSATION_ID,
        },
      });
      expect(result.overallScore).toBe(74);
      expect(result.pros).toContain('Clear communicator');
      expect(result.skillRatings).toEqual(SAMPLE_SKILL_RATINGS);
      expect(result.questionFeedback).toEqual(SAMPLE_QUESTION_FEEDBACK);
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
        mockElevenlabsService.waitForFinalTranscript,
      ).not.toHaveBeenCalled();
      expect(mockGenerateContent).not.toHaveBeenCalled();
      expect(result.id).toBe('eval-uuid-1');
      expect(result.questionFeedback).toEqual(SAMPLE_QUESTION_FEEDBACK);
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
          {
            provide: PlanGeneratorService,
            useValue: mockPlanGeneratorService,
          },
          {
            provide: CodingProblemSelectorService,
            useValue: mockCodingProblemSelectorService,
          },
          {
            provide: CodingSubmissionService,
            useValue: mockCodingSubmissionService,
          },
        ],
      }).compile();
      const unconfiguredService =
        module.get<InterviewsService>(InterviewsService);

      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: null,
      });
      mockElevenlabsService.waitForFinalTranscript.mockResolvedValue(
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
      mockElevenlabsService.waitForFinalTranscript.mockResolvedValue(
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

    // ── Failure-mode regression (S1.5) ──────────────────────────────
    // Even with structured-output requested, Gemini occasionally
    // returns text that isn't valid JSON (rare but documented in OSS
    // deployments). The evaluator must fail loudly with our
    // InternalServerErrorException, NOT crash the request handler
    // with a SyntaxError that bubbles past Nest's error filter.
    it('throws InternalServerErrorException when Gemini returns malformed JSON', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview(),
        evaluation: null,
      });
      mockElevenlabsService.waitForFinalTranscript.mockResolvedValue(
        sampleConversation,
      );
      mockPrismaService.user.findUnique.mockResolvedValue(mockUserWithProfile);
      // The candidate-facing path: Gemini "succeeds" at the HTTP
      // level but emits text that breaks JSON.parse. We must not
      // crash; we must throw a controlled exception.
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '{ "cvScore": 80, "missing":' },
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
        category: InterviewCategory.TECHNICAL,
        discipline: Discipline.BACKEND,
        specialization: Specialization.GENERAL_BACKEND,
        difficulty: InterviewDifficulty.MID,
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
