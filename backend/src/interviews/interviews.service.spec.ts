import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InterviewsService } from './interviews.service';
import { PlanGeneratorService } from './plan-generator.service';
import { EvaluationQueueService } from './evaluation-queue.service';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { ElevenlabsService } from '../elevenlabs/elevenlabs.service';
import { CodingProblemSelectorService } from '../coding-interview/coding-problem-selector.service';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreditsService } from '../credits/credits.service';
import { PlatformSettingsService } from '../admin/platform-settings.service';
import { JobsService } from '../jobs/jobs.service';
import {
  VisualSignalsService,
  type VisualSignalSummary,
} from './visual-signals.service';
import {
  Discipline,
  EvaluationStatus,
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
  const actual = jest.requireActual<typeof import('@google/generative-ai')>(
    '@google/generative-ai',
  );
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
    clerkOrgId: null,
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
    customInstructions: null,
    ...overrides,
  };
}

const BASE_CREATE_DTO = {
  category: InterviewCategory.TECHNICAL,
  discipline: Discipline.BACKEND,
  specialization: Specialization.GENERAL_BACKEND,
  difficulty: InterviewDifficulty.MID,
} as const;

const PREPARED_PLAN = {
  subareas: [
    {
      title: 'Role evidence',
      focus: 'Verify the strongest CV-to-role overlap.',
      primaryQuestion:
        'Tell me about the most relevant production system you personally owned.',
      evidenceTarget: 'Personal ownership, scale, decisions, and outcome.',
      followUpAngles: ['What tradeoff did you make?', 'What would you change?'],
    },
    {
      title: 'Requirement depth',
      focus: 'Verify depth against a high-priority role requirement.',
      primaryQuestion:
        'Describe a production decision that best demonstrates your depth in this role.',
      evidenceTarget:
        'A concrete decision, constraints, and justified tradeoff.',
      followUpAngles: ['What alternative did you reject?'],
    },
    {
      title: 'Failure reflection',
      focus: 'Test learning and judgment through a real failure mode.',
      primaryQuestion:
        'Tell me about a relevant failure you owned and what you changed afterward.',
      evidenceTarget: 'Ownership, diagnosis, corrective action, and learning.',
      followUpAngles: ['How did you know the change worked?'],
    },
  ],
  maxFollowupsPerSubarea: 2,
  rationale: 'The plan verifies the most important role evidence.',
  alignment: {
    status: 'PARTIAL_MATCH' as const,
    summary: 'Relevant backend evidence exists, but Kafka is unproven.',
    matchedSignals: ['Backend API ownership'],
    gaps: ['Kafka'],
    verificationQuestion: 'What direct Kafka experience do you have?',
  },
};

// Per-question coaching feedback fixture used by both the persisted-row
// fixture and the simulated Gemini response, so the test asserts exactly
// what the service sees end-to-end.
const SAMPLE_QUESTION_FEEDBACK = [
  {
    question: 'Tell me about yourself',
    candidateAnswer: 'You introduced yourself as a backend engineer.',
    feedback: 'Solid hook but lacked concrete impact or scale signals.',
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

const mockPrismaService = mockDeep<PrismaService>();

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

// The detached evaluation queue. enqueueEvaluation just records intent here;
// the worker (processEvaluation) is exercised by calling the method directly.
const mockEvaluationQueueService = {
  registerProcessor: jest.fn(),
  enqueue: jest.fn(),
};

// In-app notification fan-out. notify is best-effort (the service swallows
// errors), so the mock resolves to null and tests assert it was called.
const mockNotificationsService = {
  notify: jest.fn().mockResolvedValue(null),
  emitInterviewStatus: jest.fn(),
};

const mockVisualSignalsService = {
  summarize: jest.fn().mockResolvedValue(null),
};

const mockPlatformSettingsService = {
  isVisualAffectEnabled: jest.fn().mockResolvedValue(false),
};

const mockJobsService = {
  assertJobApplicationAllowed: jest.fn(),
  buildInterviewContext: jest.fn(),
};

const mockCreditsService = {
  spend: jest.fn().mockResolvedValue(40),
  grant: jest.fn().mockResolvedValue(50),
  getBalance: jest.fn().mockResolvedValue(50),
  getOrCreateAccount: jest.fn(),
  listTransactions: jest.fn(),
};

const SAMPLE_VISUAL_SUMMARY: VisualSignalSummary = {
  sampleCount: 10,
  coverageMs: 60_000,
  source: 'browser-face-detector-v1',
  overall: {
    confidenceScore: 66,
    nervousnessScore: 34,
    uncertaintyScore: 38,
    attentionScore: 78,
    facePresentRatio: 0.92,
    lightingQuality: 74,
    motionScore: 22,
  },
  candidateAnswering: {
    confidenceScore: 61,
    nervousnessScore: 42,
    uncertaintyScore: 45,
    attentionScore: 73,
    facePresentRatio: 0.9,
    lightingQuality: 72,
    motionScore: 28,
  },
  aiSpeaking: null,
  highNervousnessWindows: [],
  lowConfidenceWindows: [],
  notes: ['Visual delivery signals were stable and usable.'],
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
        {
          provide: EvaluationQueueService,
          useValue: mockEvaluationQueueService,
        },
        {
          provide: NotificationsService,
          useValue: mockNotificationsService,
        },
        {
          provide: VisualSignalsService,
          useValue: mockVisualSignalsService,
        },
        {
          provide: CreditsService,
          useValue: mockCreditsService,
        },
        {
          provide: PlatformSettingsService,
          useValue: mockPlatformSettingsService,
        },
        { provide: JobsService, useValue: mockJobsService },
      ],
    }).compile();

    service = module.get<InterviewsService>(InterviewsService);
    jest.clearAllMocks();
    mockReset(mockPrismaService);
    mockVisualSignalsService.summarize.mockResolvedValue(null);
    mockPlatformSettingsService.isVisualAffectEnabled.mockResolvedValue(false);
    mockJobsService.buildInterviewContext.mockReturnValue(
      'JOB TITLE: Senior Backend Engineer\nRECRUITER JOB DESCRIPTION:\nBuild APIs.',
    );
    // Run interactive-transaction callbacks against the same prisma mock so
    // `tx.interview.create(...)` is the asserted mock; default the charge ok.
    (mockPrismaService.$transaction as unknown as jest.Mock).mockImplementation(
      (cb: (tx: typeof mockPrismaService) => unknown) => cb(mockPrismaService),
    );
    mockCreditsService.spend.mockResolvedValue(40);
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
          clerkOrgId: null,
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
          customInstructions: null,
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

    it('derives job-linked room requirements from the server-owned posting', async () => {
      mockJobsService.assertJobApplicationAllowed.mockResolvedValue({
        job: {
          id: MOCK_JOB_ID,
          clerkOrgId: 'org_1',
          title: 'Senior Platform Engineer',
          seniority: InterviewDifficulty.SENIOR,
          stages: [InterviewCategory.TECHNICAL],
          discipline: Discipline.BACKEND,
          specialization: Specialization.JAVA_SPRING,
          skills: ['Java', 'Kafka'],
          language: 'English',
        },
        invitation: null,
      });
      mockPrismaService.interview.create.mockResolvedValue(
        makeMockInterview({
          jobId: MOCK_JOB_ID,
          clerkOrgId: 'org_1',
          difficulty: InterviewDifficulty.SENIOR,
        }),
      );

      const result = await service.create(MOCK_CANDIDATE_ID, {
        ...BASE_CREATE_DTO,
        jobId: MOCK_JOB_ID,
      });

      expect(mockPrismaService.interview.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          jobId: MOCK_JOB_ID,
          clerkOrgId: 'org_1',
          discipline: Discipline.BACKEND,
          specialization: Specialization.JAVA_SPRING,
          difficulty: InterviewDifficulty.SENIOR,
          targetRoleOverride: 'Senior Platform Engineer',
          seniorityOverride: InterviewDifficulty.SENIOR,
          techStackOverride: ['Java', 'Kafka'],
          targetJobDescription:
            'JOB TITLE: Senior Backend Engineer\nRECRUITER JOB DESCRIPTION:\nBuild APIs.',
          customInstructions: null,
        }),
      });
      expect(result.jobId).toBe(MOCK_JOB_ID);
      expect(mockCreditsService.spend).not.toHaveBeenCalled();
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

  describe('prepareLiveRoom', () => {
    it('generates the complete plan before returning an unprepared room', async () => {
      const unprepared = makeMockInterview({
        generatedPlan: null,
        targetJobDescription: 'Requires NestJS and Kafka.',
        customInstructions: 'Use production scenarios.',
      });
      const prepared = makeMockInterview({
        generatedPlan: PREPARED_PLAN,
        targetJobDescription: unprepared.targetJobDescription,
        customInstructions: unprepared.customInstructions,
      });
      mockPrismaService.interview.findUnique
        .mockResolvedValueOnce(unprepared)
        .mockResolvedValueOnce(unprepared)
        .mockResolvedValueOnce(prepared);
      mockPrismaService.user.findUnique.mockResolvedValue({
        cvText: 'Built NestJS APIs in production.',
        cvAnalyses: [],
      } as never);
      mockPlanGeneratorService.generatePlan.mockResolvedValue(PREPARED_PLAN);
      mockPrismaService.interview.update.mockResolvedValue(prepared);

      const result = await service.prepareLiveRoom(
        MOCK_INTERVIEW_ID,
        MOCK_CANDIDATE_ID,
        30,
      );

      expect(mockPlanGeneratorService.generatePlan).toHaveBeenCalledWith(
        expect.objectContaining({
          cvText: 'Built NestJS APIs in production.',
          jobDescription: 'Requires NestJS and Kafka.',
          customInstructions: 'Use production scenarios.',
        }),
      );
      expect(result.generatedPlan).toEqual(PREPARED_PLAN);
    });

    it('is idempotent when the room already has the complete contract', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(
        makeMockInterview({ generatedPlan: PREPARED_PLAN }),
      );

      const result = await service.prepareLiveRoom(
        MOCK_INTERVIEW_ID,
        MOCK_CANDIDATE_ID,
        30,
      );

      expect(result.generatedPlan).toEqual(PREPARED_PLAN);
      expect(mockPlanGeneratorService.generatePlan).not.toHaveBeenCalled();
    });

    it('rejects typed assessment rooms', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(
        makeMockInterview({ category: InterviewCategory.AI_USAGE }),
      );

      await expect(
        service.prepareLiveRoom(MOCK_INTERVIEW_ID, MOCK_CANDIDATE_ID, 30),
      ).rejects.toThrow(BadRequestException);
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

  // ── detached evaluation: enqueue + worker ────────────────────────────────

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

  /** Find the interview.update call whose data matches a partial shape. */
  function interviewUpdateCallWith(data: Record<string, unknown>) {
    return mockPrismaService.interview.update.mock.calls.find((call) => {
      const callData = (call[0] as { data?: Record<string, unknown> }).data;
      if (!callData) return false;
      return Object.entries(data).every(([k, v]) => callData[k] === v);
    });
  }

  describe('enqueueEvaluation', () => {
    it('persists conversationId + QUEUED and enqueues a fresh interview', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({
          evaluationStatus: EvaluationStatus.NOT_STARTED,
        }),
        evaluation: null,
      });
      mockPrismaService.interview.update.mockResolvedValue(makeMockInterview());

      const result = await service.enqueueEvaluation(
        MOCK_INTERVIEW_ID,
        MOCK_CONVERSATION_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(result.status).toBe(EvaluationStatus.QUEUED);
      expect(
        interviewUpdateCallWith({
          conversationId: MOCK_CONVERSATION_ID,
          evaluationStatus: EvaluationStatus.QUEUED,
        }),
      ).toBeDefined();
      expect(mockEvaluationQueueService.enqueue).toHaveBeenCalledWith(
        MOCK_INTERVIEW_ID,
      );
      // The slow work must NOT run on the request path.
      expect(
        mockElevenlabsService.waitForFinalTranscript,
      ).not.toHaveBeenCalled();
    });

    it('stores English spoken conversation without queueing until MCQ answers exist', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({
          category: InterviewCategory.ENGLISH_PROFICIENCY,
          evaluationStatus: EvaluationStatus.NOT_STARTED,
          englishMcqAttempt: null,
        }),
        evaluation: null,
      });
      mockPrismaService.interview.update.mockResolvedValue(makeMockInterview());

      const result = await service.enqueueEvaluation(
        MOCK_INTERVIEW_ID,
        MOCK_CONVERSATION_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(result.status).toBe(EvaluationStatus.NOT_STARTED);
      expect(
        interviewUpdateCallWith({
          conversationId: MOCK_CONVERSATION_ID,
          evaluationStatus: EvaluationStatus.NOT_STARTED,
        }),
      ).toBeDefined();
      expect(mockEvaluationQueueService.enqueue).not.toHaveBeenCalled();
    });

    it('returns COMPLETED without enqueuing when an evaluation already exists', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({ evaluationStatus: EvaluationStatus.COMPLETED }),
        evaluation: makeMockEvaluation(),
      });

      const result = await service.enqueueEvaluation(
        MOCK_INTERVIEW_ID,
        MOCK_CONVERSATION_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(result.status).toBe(EvaluationStatus.COMPLETED);
      expect(mockEvaluationQueueService.enqueue).not.toHaveBeenCalled();
    });

    it('does not double-enqueue an in-flight (PROCESSING) interview', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({ evaluationStatus: EvaluationStatus.PROCESSING }),
        evaluation: null,
      });

      const result = await service.enqueueEvaluation(
        MOCK_INTERVIEW_ID,
        MOCK_CONVERSATION_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(result.status).toBe(EvaluationStatus.PROCESSING);
      expect(mockEvaluationQueueService.enqueue).not.toHaveBeenCalled();
    });

    it('re-enqueues a previously FAILED interview (retry path)', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({
          evaluationStatus: EvaluationStatus.FAILED,
          evaluationError: 'Gemini overloaded',
        }),
        evaluation: null,
      });
      mockPrismaService.interview.update.mockResolvedValue(makeMockInterview());

      const result = await service.enqueueEvaluation(
        MOCK_INTERVIEW_ID,
        MOCK_CONVERSATION_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(result.status).toBe(EvaluationStatus.QUEUED);
      expect(mockEvaluationQueueService.enqueue).toHaveBeenCalledWith(
        MOCK_INTERVIEW_ID,
      );
    });

    it('throws NotFoundException when the interview does not exist', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(null);
      await expect(
        service.enqueueEvaluation(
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
        service.enqueueEvaluation(
          MOCK_INTERVIEW_ID,
          MOCK_CONVERSATION_ID,
          MOCK_CANDIDATE_ID,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('submitEnglishMcqAttempt', () => {
    it('requires the spoken English step before accepting MCQ answers', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({
          category: InterviewCategory.ENGLISH_PROFICIENCY,
          conversationId: null,
        }),
        evaluation: null,
      });

      await expect(
        service.submitEnglishMcqAttempt(MOCK_INTERVIEW_ID, MOCK_CANDIDATE_ID, [
          { questionId: 'english-q-1', selectedIndex: 0 },
        ]),
      ).rejects.toThrow(BadRequestException);

      expect(
        mockPrismaService.englishMcqQuestion.findMany,
      ).not.toHaveBeenCalled();
      expect(mockEvaluationQueueService.enqueue).not.toHaveBeenCalled();
    });
  });

  describe('processEvaluation (background worker)', () => {
    it('runs the pipeline, persists the evaluation, and marks COMPLETED', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({ conversationId: MOCK_CONVERSATION_ID }),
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

      await service.processEvaluation(MOCK_INTERVIEW_ID);

      expect(mockElevenlabsService.waitForFinalTranscript).toHaveBeenCalledWith(
        MOCK_CONVERSATION_ID,
      );
      expect(mockPrismaService.interviewEvaluation.create).toHaveBeenCalledWith(
        {
          data: expect.objectContaining({
            interviewId: MOCK_INTERVIEW_ID,
            overallScore: 74,
            skillRatings: SAMPLE_SKILL_RATINGS,
          }),
        },
      );
      expect(
        interviewUpdateCallWith({
          status: InterviewStatus.COMPLETED,
          evaluationStatus: EvaluationStatus.COMPLETED,
        }),
      ).toBeDefined();
      // Self-practice run (jobId null) → the candidate gets an in-app
      // notification deep-linking to their scorecard.
      expect(mockNotificationsService.notify).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: MOCK_CANDIDATE_ID,
          type: 'EVALUATION_READY',
          link: `/interview/${MOCK_INTERVIEW_ID}/results`,
        }),
      );
      // The candidate's "scoring…" page is also pushed the terminal status
      // so it can advance without waiting for its next poll.
      expect(mockNotificationsService.emitInterviewStatus).toHaveBeenCalledWith(
        MOCK_CANDIDATE_ID,
        expect.objectContaining({
          interviewId: MOCK_INTERVIEW_ID,
          evaluationStatus: EvaluationStatus.COMPLETED,
        }),
      );
      expect(mockVisualSignalsService.summarize).not.toHaveBeenCalled();
    });

    it('skips the ElevenLabs transcript fetch when EVAL_FAKE=1 (E2E hook)', async () => {
      process.env.EVAL_FAKE = '1';
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({ conversationId: MOCK_CONVERSATION_ID }),
        evaluation: null,
      });
      mockPrismaService.user.findUnique.mockResolvedValue(mockUserWithProfile);
      mockPrismaService.interviewEvaluation.create.mockResolvedValue(
        makeMockEvaluation(),
      );
      mockPrismaService.interview.update.mockResolvedValue(makeMockInterview());

      try {
        await service.processEvaluation(MOCK_INTERVIEW_ID);

        // The external voice API is never touched on the deterministic path.
        expect(
          mockElevenlabsService.waitForFinalTranscript,
        ).not.toHaveBeenCalled();
        // …yet a scorecard is still persisted + the interview marked COMPLETED.
        expect(mockPrismaService.interviewEvaluation.create).toHaveBeenCalled();
        expect(
          interviewUpdateCallWith({
            evaluationStatus: EvaluationStatus.COMPLETED,
          }),
        ).toBeDefined();
      } finally {
        delete process.env.EVAL_FAKE;
      }
    });

    it('includes visual affect summary only when the feature flag is enabled', async () => {
      mockPlatformSettingsService.isVisualAffectEnabled.mockResolvedValue(true);
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({ conversationId: MOCK_CONVERSATION_ID }),
        evaluation: null,
      });
      mockElevenlabsService.waitForFinalTranscript.mockResolvedValue(
        sampleConversation,
      );
      mockPrismaService.user.findUnique.mockResolvedValue(mockUserWithProfile);
      mockVisualSignalsService.summarize.mockResolvedValue(
        SAMPLE_VISUAL_SUMMARY,
      );
      mockGeminiReturns(SAMPLE_EVALUATOR_JSON);
      mockPrismaService.interviewEvaluation.create.mockResolvedValue(
        makeMockEvaluation(),
      );
      mockPrismaService.interview.update.mockResolvedValue(makeMockInterview());

      await service.processEvaluation(MOCK_INTERVIEW_ID);

      expect(mockVisualSignalsService.summarize).toHaveBeenCalledWith(
        MOCK_INTERVIEW_ID,
      );
      expect(mockPrismaService.interviewEvaluation.create).toHaveBeenCalledWith(
        {
          data: expect.objectContaining({
            visualConfidenceScore: 61,
            visualAnalysis: SAMPLE_VISUAL_SUMMARY,
          }),
        },
      );
    });

    it('skips the candidate notification for recruiter-flow runs (jobId set)', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({
          conversationId: MOCK_CONVERSATION_ID,
          jobId: MOCK_JOB_ID,
        }),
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
      mockPrismaService.interview.update.mockResolvedValue(
        makeMockInterview({ jobId: MOCK_JOB_ID }),
      );

      await service.processEvaluation(MOCK_INTERVIEW_ID);

      expect(mockNotificationsService.notify).not.toHaveBeenCalled();
    });

    it('is idempotent — marks COMPLETED without hitting Gemini when an evaluation exists', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({
          conversationId: MOCK_CONVERSATION_ID,
          evaluationStatus: EvaluationStatus.PROCESSING,
        }),
        evaluation: makeMockEvaluation(),
      });
      mockPrismaService.interview.update.mockResolvedValue(makeMockInterview());

      await service.processEvaluation(MOCK_INTERVIEW_ID);

      expect(
        mockElevenlabsService.waitForFinalTranscript,
      ).not.toHaveBeenCalled();
      expect(mockGenerateContent).not.toHaveBeenCalled();
      expect(
        interviewUpdateCallWith({
          evaluationStatus: EvaluationStatus.COMPLETED,
        }),
      ).toBeDefined();
    });

    it('marks FAILED (does not throw) when Gemini keeps failing across retries', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({ conversationId: MOCK_CONVERSATION_ID }),
        evaluation: null,
      });
      mockElevenlabsService.waitForFinalTranscript.mockResolvedValue(
        sampleConversation,
      );
      mockPrismaService.user.findUnique.mockResolvedValue(mockUserWithProfile);
      mockGenerateContent.mockRejectedValue(new Error('503 model overloaded'));
      mockPrismaService.interview.update.mockResolvedValue(makeMockInterview());
      // Skip the real backoff waits so the 4-attempt loop runs instantly.
      jest
        .spyOn(service as unknown as { sleep: () => Promise<void> }, 'sleep')
        .mockResolvedValue(undefined);

      // Must not throw — failures are recorded on the row.
      await expect(
        service.processEvaluation(MOCK_INTERVIEW_ID),
      ).resolves.toBeUndefined();

      const failedCall = interviewUpdateCallWith({
        evaluationStatus: EvaluationStatus.FAILED,
      });
      expect(failedCall).toBeDefined();
      const data = (failedCall![0] as { data: { evaluationError: string } })
        .data;
      // runEvaluator maps transient Gemini errors to a friendly message; we
      // just assert a non-empty reason was persisted for the UI to surface.
      expect(data.evaluationError.length).toBeGreaterThan(0);
    });

    it('marks FAILED when no conversationId is on the row', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        ...makeMockInterview({ conversationId: null }),
        evaluation: null,
      });
      mockPrismaService.interview.update.mockResolvedValue(makeMockInterview());

      await service.processEvaluation(MOCK_INTERVIEW_ID);

      expect(
        interviewUpdateCallWith({ evaluationStatus: EvaluationStatus.FAILED }),
      ).toBeDefined();
      expect(
        mockElevenlabsService.waitForFinalTranscript,
      ).not.toHaveBeenCalled();
    });
  });

  describe('getEvaluationStatus', () => {
    it('returns the row status for the owner', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        candidateId: MOCK_CANDIDATE_ID,
        evaluationStatus: EvaluationStatus.FAILED,
        evaluationError: 'Gemini overloaded',
        evaluationAttempts: 4,
      });

      const result = await service.getEvaluationStatus(
        MOCK_INTERVIEW_ID,
        MOCK_CANDIDATE_ID,
      );

      expect(result).toEqual({
        status: EvaluationStatus.FAILED,
        error: 'Gemini overloaded',
        attempts: 4,
      });
    });

    it('throws ForbiddenException for a non-owner', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue({
        candidateId: 'user_other',
        evaluationStatus: EvaluationStatus.QUEUED,
        evaluationError: null,
        evaluationAttempts: 0,
      });
      await expect(
        service.getEvaluationStatus(MOCK_INTERVIEW_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException when the interview is missing', async () => {
      mockPrismaService.interview.findUnique.mockResolvedValue(null);
      await expect(
        service.getEvaluationStatus(MOCK_INTERVIEW_ID, MOCK_CANDIDATE_ID),
      ).rejects.toThrow(NotFoundException);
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
