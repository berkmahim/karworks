import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import {
  CreditTxnReason,
  Discipline,
  EvaluationStatus,
  Interview,
  InterviewCategory,
  InterviewDifficulty,
  InterviewEvaluation,
  InterviewStatus,
  Prisma,
  Specialization,
} from '@prisma/client';
import { CreditsService } from '../credits/credits.service';
import { CREDIT_COSTS } from '../credits/credit-costs';
import { InsufficientCreditsException } from '../credits/insufficient-credits.exception';
import {
  GoogleGenerativeAI,
  SchemaType,
  type GenerativeModel,
  type Schema,
} from '@google/generative-ai';
import * as Sentry from '@sentry/nestjs';
import { PrismaService } from '../prisma/prisma.service';
import {
  ElevenlabsService,
  ConversationSummary,
} from '../elevenlabs/elevenlabs.service';
import {
  computeDeliveryMetrics,
  type DeliveryMetrics,
} from './delivery-metrics';
import {
  fakeConversationSummary,
  fakeEvaluatorResult,
} from './eval-fake.fixtures';
import {
  PlanGeneratorService,
  type GeneratedInterviewPlan,
  type GeneratePlanInput,
  isPreparedInterviewPlan,
} from './plan-generator.service';
import { CodingProblemSelectorService } from '../coding-interview/coding-problem-selector.service';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { GeneratedInterviewPlanDto } from './dto/interview-response.dto';
import { DifficultySuggestionDto } from './dto/difficulty-suggestion.dto';
import { InterviewResponseDto } from './dto/interview-response.dto';
import { EvaluationResponseDto } from './dto/evaluation-response.dto';
import { EvaluationStatusDto } from './dto/evaluation-status.dto';
import { EvaluationQueueService } from './evaluation-queue.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  VisualSignalsService,
  type VisualSignalSummary,
} from './visual-signals.service';
import {
  fenceUntrusted,
  UNTRUSTED_INPUT_DIRECTIVE,
} from '../common/llm/untrusted-input';
import { PlatformSettingsService } from '../admin/platform-settings.service';
import { InterviewListItemDto } from './dto/interview-list-item.dto';
import { PublicInterviewDto } from './dto/public-interview.dto';
import { cefrLevelFromScore } from './cefr-level';
import {
  aiScenarioRowToView,
  englishQuestionRowToView,
  pickAiUsageScenario,
  pickEnglishQuestions,
} from './typed-assessment-content';
import {
  buildAiUsageConversationSummary,
  buildEnglishMcqConversationSummary,
  gradeEnglishMcqAttempt,
  type AiUsageSubmissionPayload,
  type EnglishMcqAttemptPayload,
} from './typed-assessment';
import type { AiUsageScenarioDto } from './dto/ai-usage-assessment.dto';
import type {
  EnglishMcqAttemptResponseDto,
  EnglishMcqQuestionSetDto,
} from './dto/english-proficiency.dto';
import { JobsService } from '../jobs/jobs.service';

/** How many times the background worker retries a single evaluation. */
const MAX_EVALUATION_ATTEMPTS = 4;
/** Base delay for exponential backoff between evaluation attempts (ms). */
const EVALUATION_RETRY_BASE_MS = 3_000;

// ── Prisma include spec for profile + CV fields used by the evaluator ─────────
const EVALUATOR_PROFILE_INCLUDE = {
  education: true,
  experiences: true,
  projects: true,
} as const;

/**
 * Renders a (category, discipline, specialization) triple as a human-readable
 * phrase the evaluator prompt can drop inline ("React frontend", "Java/Spring
 * backend", "live coding session", "HR / behavioural interview"). The
 * "GENERAL_*" specializations collapse to just the discipline label since
 * they're the no-specific-tech cases.
 */
function formatTaxonomyForPrompt(
  category: Interview['category'],
  discipline: Interview['discipline'],
  specialization: Interview['specialization'],
): string {
  if (category === InterviewCategory.LIVE_CODING) return 'live coding session';
  if (category === InterviewCategory.AI_USAGE) {
    return 'AI usage / prompt-authoring assessment';
  }
  if (category === InterviewCategory.ENGLISH_PROFICIENCY) {
    return 'English proficiency assessment';
  }
  if (category === InterviewCategory.HR) {
    return 'HR / behavioural interview';
  }
  // TECHNICAL (or legacy null) — fall through to the discipline/spec wording.
  if (!discipline && !specialization) return 'software engineering';
  const disciplineLabel = (discipline ?? '').toLowerCase().replace(/_/g, ' ');
  if (!specialization || specialization.startsWith('GENERAL_')) {
    return disciplineLabel || 'software engineering';
  }
  const specLabel = specialization.toLowerCase().replace(/_/g, ' ');
  return disciplineLabel ? `${specLabel} (${disciplineLabel})` : specLabel;
}

/**
 * Per-question coaching feedback. One entry per substantive interviewer
 * question. The `suggestedAnswer` and `exampleToStandOut` fields are what
 * make the scorecard actionable — instead of "you struggled with X", the
 * candidate sees "you said Y, a stronger answer would have been Z, and
 * mentioning concrete project A would have made you stand out".
 */
export interface QuestionFeedback {
  /** The interviewer's question, paraphrased if the original was rambling. */
  question: string;
  /** Faithful 1-2 sentence summary of what the candidate actually said. */
  candidateAnswer: string;
  /** What was strong, weak, missing, or muddled about the answer. */
  feedback: string;
  /** A model "would-have-been-stronger" rewrite for this same question. */
  suggestedAnswer: string;
  /**
   * Optional concrete example or anecdote that would have elevated the
   * answer — left empty when no such hook is obvious from the candidate's
   * profile / transcript.
   */
  exampleToStandOut: string;
  /** Quick at-a-glance rating for sorting / colour-coding the UI. */
  strength: 'strong' | 'adequate' | 'weak';
}

/**
 * One per-skill radar rating produced by the evaluator. Each interview
 * category is scored against a FIXED set of competencies (see
 * `SKILL_RUBRIC_BY_CATEGORY`) so the candidate radar chart — and the
 * future recruiter-side comparison — always have consistent axes.
 */
export interface SkillRating {
  /** Competency name — one of the fixed labels for the category. */
  skill: string;
  /** 0-100 rating for this competency. */
  score: number;
  /** One-sentence, second-person justification for the score. */
  summary: string;
}

/**
 * Shape of the JSON the Gemini evaluator returns. Enforced via Structured
 * Outputs (`responseSchema`) so the parsed JSON is safe to persist directly.
 */
export interface EvaluatorResult {
  cvScore: number;
  interviewScore: number;
  overallScore: number;
  pros: string[];
  cons: string[];
  cvDiscrepancies: string[];
  hiddenStrengths: string[];
  detailedFeedback: string;
  questionFeedback: QuestionFeedback[];
  skillRatings: SkillRating[];
}

/**
 * Gemini structured-output schema for the Deep Evaluation. Matches
 * `EvaluatorResult` 1:1 so the parsed JSON is safe to persist directly.
 */
const EVALUATION_RESPONSE_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    cvScore: { type: SchemaType.INTEGER },
    interviewScore: { type: SchemaType.INTEGER },
    overallScore: { type: SchemaType.INTEGER },
    pros: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    cons: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    cvDiscrepancies: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    hiddenStrengths: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    detailedFeedback: { type: SchemaType.STRING },
    skillRatings: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          skill: { type: SchemaType.STRING },
          score: { type: SchemaType.INTEGER },
          summary: { type: SchemaType.STRING },
        },
        required: ['skill', 'score', 'summary'],
      },
    },
    questionFeedback: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          question: { type: SchemaType.STRING },
          candidateAnswer: { type: SchemaType.STRING },
          feedback: { type: SchemaType.STRING },
          suggestedAnswer: { type: SchemaType.STRING },
          exampleToStandOut: { type: SchemaType.STRING },
          strength: {
            // The Gemini SDK requires `format: "enum"` whenever `enum` is set
            // on a STRING schema — without it the type is `EnumStringSchema`
            // and TS rejects the literal. The runtime contract is identical.
            type: SchemaType.STRING,
            format: 'enum',
            enum: ['strong', 'adequate', 'weak'],
          },
        },
        required: [
          'question',
          'candidateAnswer',
          'feedback',
          'suggestedAnswer',
          'exampleToStandOut',
          'strength',
        ],
      },
    },
  },
  required: [
    'cvScore',
    'interviewScore',
    'overallScore',
    'pros',
    'cons',
    'cvDiscrepancies',
    'hiddenStrengths',
    'detailedFeedback',
    'skillRatings',
    'questionFeedback',
  ],
};

/**
 * Fixed radar axes per interview category. The evaluator scores EVERY
 * skill in the list for the interview's category, so two candidates who
 * sat the same category are always directly comparable on the radar
 * chart. LIVE_CODING is absent — coding sessions are scored by
 * `CodingCodeReviewService`, not this transcript evaluator.
 */
const SKILL_RUBRIC_BY_CATEGORY: Partial<
  Record<
    InterviewCategory,
    ReadonlyArray<{ skill: string; description: string }>
  >
> = {
  [InterviewCategory.HR]: [
    {
      skill: 'Communication',
      description: 'clarity, concision and structure of spoken answers',
    },
    {
      skill: 'Storytelling',
      description:
        'answers grounded in specific situations and shaped like STAR (Situation, Task, Action, Result)',
    },
    {
      skill: 'Ownership',
      description:
        'initiative and personal accountability for outcomes — "I" rather than "we"',
    },
    {
      skill: 'Collaboration',
      description:
        'working with others, seeking and acting on feedback, building trust',
    },
    {
      skill: 'Adaptability',
      description:
        'handling ambiguity, conflict and setbacks without losing momentum',
    },
    {
      skill: 'Self-Awareness',
      description: 'honest reflection on mistakes and a genuine growth mindset',
    },
  ],
  [InterviewCategory.TECHNICAL]: [
    {
      skill: 'Technical Depth',
      description:
        'genuine understanding below the surface, not just definitions',
    },
    {
      skill: 'Problem Solving',
      description: 'decomposing problems and reasoning toward a solution',
    },
    {
      skill: 'Communication',
      description: 'explaining technical ideas clearly and precisely',
    },
    {
      skill: 'Trade-off Reasoning',
      description: 'weighing alternatives and justifying decisions',
    },
    {
      skill: 'Practical Experience',
      description:
        'concrete, hands-on production stories rather than pure theory',
    },
    {
      skill: 'Fundamentals',
      description: 'command of the core fundamentals the role assumes',
    },
  ],
  [InterviewCategory.SYSTEM_DESIGN]: [
    {
      skill: 'Requirements Framing',
      description:
        'clarifying scope, constraints and success criteria up front',
    },
    {
      skill: 'High-Level Design',
      description: 'a coherent architecture with sensible component boundaries',
    },
    {
      skill: 'Data Modelling',
      description: 'storage choices, schema design and access patterns',
    },
    {
      skill: 'Scalability',
      description: 'reasoning about load, bottlenecks and horizontal scaling',
    },
    {
      skill: 'Trade-off Reasoning',
      description: 'weighing alternatives and justifying decisions',
    },
    {
      skill: 'Failure Modes',
      description: 'anticipating failure, degradation and operational concerns',
    },
  ],
  [InterviewCategory.AI_USAGE]: [
    {
      skill: 'Prompt Clarity',
      description:
        'clear instructions, role framing, success criteria and expected output format',
    },
    {
      skill: 'Problem Framing',
      description:
        'ability to explain the product/code problem before asking for implementation',
    },
    {
      skill: 'Context Completeness',
      description:
        'including constraints, existing architecture, edge cases and missing unknowns',
    },
    {
      skill: 'Iteration Guidance',
      description:
        'how well the candidate would steer, critique and refine AI output',
    },
    {
      skill: 'Output Validation',
      description:
        'asking for tests, verification, failure cases and review before shipping',
    },
    {
      skill: 'Tool Awareness',
      description:
        'understanding what AI coding assistants are good at and where human ownership remains necessary',
    },
  ],
  [InterviewCategory.ENGLISH_PROFICIENCY]: [
    {
      skill: 'Spoken Clarity',
      description: 'clear pronunciation, pacing and intelligible explanation',
    },
    {
      skill: 'Grammar',
      description: 'correct sentence structure, tense and preposition use',
    },
    {
      skill: 'Vocabulary',
      description: 'range and precision of general and technical vocabulary',
    },
    {
      skill: 'Fluency',
      description: 'smooth expression with limited hesitation or repair loops',
    },
    {
      skill: 'Comprehension',
      description:
        'understanding the question and answering what was actually asked',
    },
    {
      skill: 'Written Accuracy',
      description:
        'MCQ-backed command of written grammar, phrasing and professional English',
    },
  ],
};

/** Resolve the skill rubric for a category, defaulting to TECHNICAL. */
function skillRubricFor(
  category: InterviewCategory | null,
): ReadonlyArray<{ skill: string; description: string }> {
  return (
    (category && SKILL_RUBRIC_BY_CATEGORY[category]) ??
    SKILL_RUBRIC_BY_CATEGORY[InterviewCategory.TECHNICAL]!
  );
}

function isTypedEvaluationCategory(category: InterviewCategory): boolean {
  return (
    category === InterviewCategory.AI_USAGE ||
    category === InterviewCategory.ENGLISH_PROFICIENCY
  );
}

/**
 * InterviewsService handles all business logic for interview session lifecycle,
 * including the Deep Evaluation pipeline that fuses the candidate's CV, profile
 * and conversation transcript into a structured scorecard.
 */
@Injectable()
export class InterviewsService implements OnModuleInit {
  private readonly logger = new Logger(InterviewsService.name);
  private readonly evaluatorModel: GenerativeModel | null;
  private readonly evaluatorModelName =
    process.env.GEMINI_MODEL ?? 'gemini-flash-latest';

  constructor(
    private readonly prisma: PrismaService,
    private readonly elevenlabs: ElevenlabsService,
    private readonly planGenerator: PlanGeneratorService,
    private readonly problemSelector: CodingProblemSelectorService,
    private readonly codingSubmissions: CodingSubmissionService,
    private readonly evaluationQueue: EvaluationQueueService,
    private readonly notifications: NotificationsService,
    private readonly visualSignals: VisualSignalsService,
    private readonly credits: CreditsService,
    private readonly platformSettings: PlatformSettingsService,
    private readonly jobs: JobsService,
  ) {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    if (!apiKey) {
      this.logger.warn(
        'GOOGLE_GEMINI_API_KEY not set — interview evaluation will fail until it is configured.',
      );
      this.evaluatorModel = null;
    } else {
      const client = new GoogleGenerativeAI(apiKey);
      this.evaluatorModel = client.getGenerativeModel({
        model: this.evaluatorModelName,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: EVALUATION_RESPONSE_SCHEMA,
        },
      });
      this.logger.log(
        `Gemini interview evaluator ready (model=${this.evaluatorModelName})`,
      );
    }
  }

  /**
   * Wire the background evaluation worker and recover any jobs interrupted by
   * a restart. A row left in QUEUED or PROCESSING means the previous process
   * died mid-flight (or before picking the job up), so we re-enqueue it — the
   * processor is idempotent (returns early if an evaluation already exists).
   */
  async onModuleInit(): Promise<void> {
    this.evaluationQueue.registerProcessor((interviewId) =>
      this.processEvaluation(interviewId),
    );

    try {
      const stuck = await this.prisma.interview.findMany({
        where: {
          evaluationStatus: {
            in: [EvaluationStatus.QUEUED, EvaluationStatus.PROCESSING],
          },
        },
        select: { id: true },
      });
      if (stuck.length > 0) {
        this.logger.warn(
          `Recovering ${stuck.length} interrupted evaluation job(s) after restart`,
        );
        for (const row of stuck) this.evaluationQueue.enqueue(row.id);
      }
    } catch (err) {
      // Recovery is best-effort — never block boot on it.
      this.logger.error('Evaluation recovery scan failed', err);
    }
  }

  /**
   * Creates a new interview session record for the authenticated candidate.
   *
   * The `candidateId` is taken from the verified Clerk JWT — never from the
   * request body — so a candidate cannot create sessions on behalf of others.
   */
  async create(
    candidateId: string,
    dto: CreateInterviewDto,
  ): Promise<InterviewResponseDto> {
    try {
      const job = dto.jobId
        ? (await this.jobs.assertJobApplicationAllowed(dto.jobId, candidateId))
            .job
        : null;
      if (job && !job.stages.includes(dto.category)) {
        throw new ForbiddenException(
          'This interview category is not configured for the job posting',
        );
      }
      if (job && dto.customInstructions?.trim()) {
        throw new BadRequestException(
          'Job-linked interviews use recruiter requirements and do not accept candidate instruction overrides',
        );
      }

      // Discipline/specialization are only meaningful for TECHNICAL; the
      // LIVE_CODING and HR flows always store null even if the client
      // accidentally sent values (DTO ValidateIf already drops them, this is
      // belt-and-braces).
      const isTechnical = dto.category === InterviewCategory.TECHNICAL;

      const data: Prisma.InterviewUncheckedCreateInput = {
        candidateId,
        jobId: job?.id ?? null,
        clerkOrgId: job?.clerkOrgId ?? null,
        status: InterviewStatus.PENDING,
        category: dto.category,
        discipline: isTechnical
          ? (job?.discipline ?? dto.discipline ?? null)
          : null,
        specialization: isTechnical
          ? (job?.specialization ?? dto.specialization ?? null)
          : null,
        difficulty: job?.seniority ?? dto.difficulty,
        targetRoleOverride: job?.title ?? dto.targetRoleOverride ?? null,
        seniorityOverride: job?.seniority ?? dto.seniorityOverride ?? null,
        techStackOverride: job?.skills ?? dto.techStackOverride ?? [],
        languageOverride: job?.language ?? dto.languageOverride ?? null,
        // Persist JD verbatim. Trim whitespace so an accidental "  " from
        // the form doesn't trigger has_job_description=true on the agent.
        targetJobDescription: job
          ? this.jobs.buildInterviewContext(job)
          : dto.targetJobDescription?.trim() || null,
        customInstructions: job ? null : dto.customInstructions?.trim() || null,
      };

      // Every self-serve single interview (technical / HR / behavioural /
      // live-coding) costs the same start fee — billed once here, never per
      // code run. Recruiter magic-link flows (jobId set) screen the candidate,
      // so they're never charged to take them.
      const shouldCharge = !job;

      // When charging, create + spend commit atomically so insufficient credits
      // (402) rolls the interview back.
      const interview: Interview = shouldCharge
        ? await this.prisma.$transaction(async (tx) => {
            const created = await tx.interview.create({ data });
            await this.credits.spend(
              candidateId,
              CREDIT_COSTS.INTERVIEW_START,
              {
                reason: CreditTxnReason.ACTION_SPEND,
                referenceType: 'interview',
                referenceId: created.id,
              },
              tx,
            );
            return created;
          })
        : await this.prisma.interview.create({ data });

      this.logger.log(
        `Interview created (id=${interview.id}, candidateId=${candidateId}, category=${interview.category}, discipline=${interview.discipline}, specialization=${interview.specialization}, difficulty=${interview.difficulty})`,
      );

      return this.toResponseDto(interview);
    } catch (error) {
      // Out-of-credits is an expected client condition (402), not a fault.
      if (error instanceof InsufficientCreditsException) throw error;
      this.logger.error(
        `Failed to create interview for candidate ${candidateId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Generate (and persist) the per-session dynamic outline for an interview.
   *
   * Why an explicit endpoint, not a step inside `create()`?
   *  - The picker calls this BEFORE the candidate hits "Start" so the
   *    preview screen can show the plan and let them regenerate / cancel.
   *  - Idempotent: re-running replaces the prior plan. The candidate may
   *    regenerate as many times as they want before starting.
   *  - Keeps `create()` cheap (no Gemini round-trip). Voice-room entry later
   *    enforces generation through `prepareLiveRoom` for every caller.
   *
   * Authorisation: ownership is enforced — only the candidate who owns
   * the interview can regenerate its plan.
   */
  async generatePlanForInterview(
    interviewId: string,
    candidateId: string,
    timeBudgetMinutes: number,
  ): Promise<GeneratedInterviewPlan> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You can only generate plans for your own interviews',
      );
    }

    const candidate = await this.prisma.user.findUnique({
      where: { id: candidateId },
      select: {
        cvText: true,
        // Pull the most recent CvAnalysis row only — that's what the agent
        // sees too, so generator + agent reason from the same picture.
        cvAnalyses: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    const latestAnalysis = candidate?.cvAnalyses[0] ?? null;
    const cvSummary = latestAnalysis
      ? [
          `Overall CV score: ${latestAnalysis.overallScore}/100.`,
          `Strengths: ${latestAnalysis.strengths.slice(0, 3).join('; ') || 'none listed'}.`,
          `Weaknesses to probe: ${latestAnalysis.weaknesses.slice(0, 3).join('; ') || 'none listed'}.`,
          `Growth areas: ${latestAnalysis.growthAreas.slice(0, 3).join('; ') || 'none listed'}.`,
          `Market fit: ${(latestAnalysis.marketFit ?? '').slice(0, 280)}`,
        ].join(' ')
      : 'No CV analysis on file.';

    const input: GeneratePlanInput = {
      cvText: candidate?.cvText ?? null,
      cvSummary,
      jobDescription: interview.targetJobDescription ?? null,
      customInstructions: interview.customInstructions ?? null,
      seniority: interview.difficulty ?? InterviewDifficulty.MID,
      category: interview.category,
      discipline: interview.discipline,
      specialization: interview.specialization,
      timeBudgetMinutes: Math.max(5, Math.min(60, timeBudgetMinutes)),
    };

    const plan = await this.planGenerator.generatePlan(input);

    // Persist on the row so the agent reads the same plan during the live
    // session. Cast through unknown — Prisma's Json input type is generic.
    await this.prisma.interview.update({
      where: { id: interviewId },
      data: {
        generatedPlan: plan as unknown as Prisma.InputJsonValue,
      },
    });

    this.logger.log(
      `Plan generated for interview ${interviewId} (${plan.subareas.length} subareas, followup-cap=${plan.maxFollowupsPerSubarea})`,
    );
    return plan;
  }

  /**
   * Prepare a voice room before the browser is allowed to connect. Legacy or
   * unprepared rows are upgraded to the full tailored-question contract here,
   * including sequential job stages that skipped the standalone preview UI.
   */
  async prepareLiveRoom(
    interviewId: string,
    candidateId: string,
    timeBudgetMinutes: number,
  ): Promise<InterviewResponseDto> {
    try {
      const interview = await this.prisma.interview.findUnique({
        where: { id: interviewId },
      });
      if (!interview) {
        throw new NotFoundException(`Interview ${interviewId} not found`);
      }
      if (interview.candidateId !== candidateId) {
        throw new ForbiddenException(
          'You can only prepare your own interview room',
        );
      }
      if (
        interview.category === InterviewCategory.LIVE_CODING ||
        interview.category === InterviewCategory.AI_USAGE
      ) {
        throw new BadRequestException(
          'This interview category does not use a live voice room',
        );
      }

      if (!isPreparedInterviewPlan(interview.generatedPlan)) {
        await this.generatePlanForInterview(
          interviewId,
          candidateId,
          timeBudgetMinutes,
        );
        const prepared = await this.prisma.interview.findUnique({
          where: { id: interviewId },
        });
        if (!prepared) {
          throw new NotFoundException(`Interview ${interviewId} not found`);
        }
        return this.toResponseDto(prepared);
      }

      return this.toResponseDto(interview);
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      this.logger.error(
        `Failed to prepare live room ${interviewId} for candidate ${candidateId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * For LIVE_CODING interviews: pick problem(s) from the curated bank
   * and persist them into `selectedProblemIds`.
   *
   * Selection strategy:
   *   1. **Gemini-aware** (preferred) — call `CodingProblemSelectorService`
   *      with the candidate's CV + JD + seniority + time budget. Gemini
   *      ranks the catalog and returns 1-2 problem slugs.
   *   2. **Deterministic fallback** — first-match-at-difficulty (the
   *      Phase A behaviour) when Gemini fails (no key, network blip,
   *      empty catalog, schema violation). Failing safe matters here:
   *      a Gemini outage shouldn't block a candidate from coding.
   *
   * Idempotent: re-running on an interview that already has assigned
   * problems is a no-op (returns the existing set). The picker can
   * call this on every "Start coding" press without double-assigning
   * if the candidate hits back + retry.
   */
  async autoAssignCodingProblems(
    interviewId: string,
    candidateId: string,
  ): Promise<{ problemIds: string[] }> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You can only assign problems for your own interviews',
      );
    }
    if (interview.category !== InterviewCategory.LIVE_CODING) {
      throw new BadRequestException(
        'Auto-assign is only valid for LIVE_CODING interviews',
      );
    }

    // Idempotent path — already assigned, return as-is.
    if (interview.selectedProblemIds.length > 0) {
      this.logger.log(
        `Interview ${interviewId} already has ${interview.selectedProblemIds.length} problem(s); skipping reassignment`,
      );
      return { problemIds: interview.selectedProblemIds };
    }

    const targetDifficulty = interview.difficulty ?? InterviewDifficulty.MID;

    // ── Path 1: Gemini-aware selection ───────────────────────────────
    // Pull the bits the selector needs and let it pick. Errors here are
    // expected (Gemini overload, missing key in dev) — caught + logged
    // + fall through to the deterministic path.
    // Time budget is seniority-derived: a STAFF candidate breezing
    // through INTERN-tier problems isn't getting much signal from 30
    // minutes, so we give them a 45-min budget which lets the
    // selector pick 2-3 problems. This is intentionally coarse —
    // letting the picker UI surface a slider would be the right
    // long-term fix (Phase C). The selector clamps to [5, 60]
    // server-side so a bad value here can't blow up.
    const timeBudgetMinutes = (() => {
      switch (targetDifficulty) {
        case InterviewDifficulty.STAFF:
        case InterviewDifficulty.SENIOR:
          return 45;
        case InterviewDifficulty.MID:
          return 35;
        case InterviewDifficulty.JUNIOR:
        case InterviewDifficulty.INTERN:
        default:
          return 25;
      }
    })();
    try {
      const catalog = await this.problemSelector.loadCatalog(interview.jobId);
      if (catalog.length === 0) {
        throw new InternalServerErrorException(
          'The coding-problem bank is empty. Run the seed script: ' +
            'npx ts-node prisma/seed-coding-problems.ts',
        );
      }

      const candidate = await this.prisma.user.findUnique({
        where: { id: candidateId },
        select: {
          cvText: true,
          cvAnalyses: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
      });
      const latestAnalysis = candidate?.cvAnalyses[0] ?? null;
      const cvSummary = latestAnalysis
        ? [
            `Overall CV score: ${latestAnalysis.overallScore}/100.`,
            `Strengths: ${(latestAnalysis.strengths ?? []).slice(0, 3).join('; ') || 'none listed'}.`,
            `Weaknesses to probe: ${(latestAnalysis.weaknesses ?? []).slice(0, 3).join('; ') || 'none listed'}.`,
            `Growth areas: ${(latestAnalysis.growthAreas ?? []).slice(0, 3).join('; ') || 'none listed'}.`,
            `Market fit: ${(latestAnalysis.marketFit ?? '').slice(0, 280)}`,
          ].join(' ')
        : 'No CV analysis on file.';

      const selection = await this.problemSelector.selectProblems({
        cvText: candidate?.cvText ?? null,
        cvSummary,
        jobDescription: interview.targetJobDescription ?? null,
        seniority: targetDifficulty,
        timeBudgetMinutes,
        catalog,
      });

      await this.prisma.interview.update({
        where: { id: interviewId },
        data: { selectedProblemIds: selection.problemIds },
      });
      this.logger.log(
        `Gemini selector picked ${selection.problemIds.length} problem(s) for interview ${interviewId}`,
      );
      return { problemIds: selection.problemIds };
    } catch (selectorErr) {
      this.logger.warn(
        `Problem selector failed; falling back to first-match-at-difficulty. ${selectorErr instanceof Error ? selectorErr.message : selectorErr}`,
      );
    }

    // ── Path 2: deterministic fallback ───────────────────────────────
    let candidates = await this.prisma.codingProblem.findMany({
      where: { difficulty: targetDifficulty },
      take: 5,
      orderBy: { createdAt: 'asc' },
    });
    if (candidates.length === 0) {
      // No match at exact difficulty (catalog still being seeded for
      // this tier). Take ANY problem so the candidate isn't blocked.
      candidates = await this.prisma.codingProblem.findMany({
        take: 5,
        orderBy: { createdAt: 'asc' },
      });
    }
    if (candidates.length === 0) {
      throw new InternalServerErrorException(
        'The coding-problem bank is empty. Run the seed script: npx ts-node prisma/seed-coding-problems.ts',
      );
    }

    const chosen = candidates[0];
    await this.prisma.interview.update({
      where: { id: interviewId },
      data: { selectedProblemIds: [chosen.id] },
    });
    this.logger.log(
      `Auto-assigned (fallback) problem "${chosen.slug}" (${chosen.difficulty}) to interview ${interviewId}`,
    );
    return { problemIds: [chosen.id] };
  }

  /**
   * Spin up a "single-question retry" interview from a specific question on
   * an existing scorecard. The candidate clicks "Try this again" on a
   * QuestionFeedback row → we create a child Interview that:
   *  - Inherits the source interview's `category` / `discipline` /
   *    `specialization` / `difficulty` (so the agent has the right context)
   *  - Sets `practiceQuestion` to the verbatim question text — the agent
   *    will lead with this instead of its usual broad opener
   *  - Records `practiceQuestionSourceInterviewId` so the retry's results
   *    page can show provenance.
   *
   * Ownership is enforced: a candidate can only retry questions from
   * interviews they own.
   */
  async createPracticeRetry(
    sourceInterviewId: string,
    candidateId: string,
    questionText: string,
  ): Promise<InterviewResponseDto> {
    if (!questionText || questionText.trim().length === 0) {
      throw new BadRequestException('practice question text is required');
    }
    // Hard-cap to keep the dynamic_variable payload sane. Real questions
    // produced by the evaluator are 1 sentence — anything beyond 500 chars
    // is almost certainly a bug or abuse.
    const cleanQuestion = questionText.trim().slice(0, 500);

    const source = await this.prisma.interview.findUnique({
      where: { id: sourceInterviewId },
    });
    if (!source) {
      throw new NotFoundException(`Interview ${sourceInterviewId} not found`);
    }
    if (source.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You can only retry questions from your own interviews',
      );
    }

    const retry = await this.prisma.interview.create({
      data: {
        candidateId,
        status: InterviewStatus.PENDING,
        // Inherit the track so the agent + evaluator get the same framing.
        category: source.category,
        discipline: source.discipline,
        specialization: source.specialization,
        difficulty: source.difficulty,
        // Carry forward overrides too — the candidate already calibrated
        // these for the original session and shouldn't have to re-pick.
        targetRoleOverride: source.targetRoleOverride,
        seniorityOverride: source.seniorityOverride,
        techStackOverride: source.techStackOverride,
        languageOverride: source.languageOverride,
        // Carry the JD too — a per-question retry should still feel like the
        // same role context, not generic.
        targetJobDescription: source.targetJobDescription,
        customInstructions: source.customInstructions,
        // The new bits — these flip the agent into "single-question" mode.
        practiceQuestion: cleanQuestion,
        practiceQuestionSourceInterviewId: sourceInterviewId,
      },
    });

    this.logger.log(
      `Practice retry created (id=${retry.id}, sourceId=${sourceInterviewId}, questionPreview="${cleanQuestion.slice(0, 60)}...")`,
    );
    return this.toResponseDto(retry);
  }

  /**
   * Bundle the data the replay page needs in a single round-trip.
   *
   * The transcript is fetched fresh from ElevenLabs each time rather than
   * cached in our DB — payload is small (a few KB of JSON), ElevenLabs
   * keeps it indefinitely, and we avoid a schema migration plus potential
   * drift if ElevenLabs reprocesses on their side.
   *
   * Authorization: ownership is enforced — a candidate can only replay
   * their own sessions. Surfaces Forbidden / NotFound consistent with the
   * rest of the controller.
   */
  async getReplay(
    interviewId: string,
    candidateId: string,
  ): Promise<{
    interviewId: string;
    conversationId: string;
    turns: Array<{
      role: string;
      message: string | null;
      timeInCallSecs: number | null;
    }>;
    durationSecs: number;
  }> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException('You can only replay your own interviews');
    }
    if (!interview.conversationId) {
      // Pre-evaluation rows or legacy rows that never went through the new
      // pipeline don't have one. The replay page will render an empty state.
      throw new NotFoundException(
        'Replay is not available for this interview yet',
      );
    }

    const conversation = await this.elevenlabs.getConversationTranscript(
      interview.conversationId,
    );

    const turns = conversation.transcript.map((t) => ({
      role: t.role,
      message: t.message ?? null,
      timeInCallSecs: t.time_in_call_secs ?? null,
    }));
    const durationSecs = turns.reduce(
      (max, t) =>
        t.timeInCallSecs && t.timeInCallSecs > max ? t.timeInCallSecs : max,
      0,
    );

    return {
      interviewId,
      conversationId: interview.conversationId,
      turns,
      durationSecs,
    };
  }

  /**
   * Returns the conversationId for an interview owned by the caller. The
   * controller uses this to authorize the audio-proxy endpoint without
   * leaking conversationIds in the URL.
   */
  async getConversationIdForCandidate(
    interviewId: string,
    candidateId: string,
  ): Promise<string> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException('You can only access your own interviews');
    }
    if (!interview.conversationId) {
      throw new NotFoundException(
        'Audio is not available for this interview yet',
      );
    }
    return interview.conversationId;
  }

  /**
   * Returns a single interview owned by the caller. Used by the live-session
   * page to read topic/difficulty so it can pass them to the ElevenLabs SDK
   * as `dynamic_variables`.
   */
  async findOne(
    interviewId: string,
    candidateId: string,
  ): Promise<InterviewResponseDto> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException('You may only view your own interviews');
    }
    return this.toResponseDto(interview);
  }

  /**
   * Delete a PENDING or IN_PROGRESS interview the candidate started but
   * never finished.
   *
   * **Why only those two states?** A COMPLETED interview is a permanent
   * audit-trail entry — the candidate's scorecard, replay, and
   * contribution to the global average all reference it. Letting a
   * candidate delete a completed interview after the fact would let
   * them "edit" their score history, which is a trust break for
   * recruiter use cases (Phase 4+).
   *
   * Cascade is governed by Prisma's `onDelete` rules. Today:
   *   - CodingSubmission has onDelete: Cascade → submissions go with it.
   *   - InterviewEvaluation can only exist for COMPLETED rows, so the
   *     "I'm deleting a half-done interview" case doesn't hit it.
   *   - SequentialInterview references via the three stage-id columns
   *     are UNIQUE — a sequential's stages can't be individually
   *     deleted without breaking the parent. We block that case here
   *     so the candidate can't half-nuke a sequential flow; they have
   *     to cancel the whole sequential (separate endpoint, later).
   */
  async deleteInterview(
    interviewId: string,
    candidateId: string,
  ): Promise<{ deleted: true }> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException('You may only delete your own interviews');
    }
    if (
      interview.status !== InterviewStatus.PENDING &&
      interview.status !== InterviewStatus.IN_PROGRESS
    ) {
      throw new BadRequestException(
        `Interview is ${interview.status} — only PENDING or IN_PROGRESS ` +
          'interviews can be deleted. Completed interviews are part of your ' +
          'permanent history.',
      );
    }
    if (interview.sequentialInterviewId) {
      throw new BadRequestException(
        'This interview is part of a sequential pipeline. Cancel the ' +
          'whole pipeline instead of deleting an individual stage.',
      );
    }
    await this.prisma.interview.delete({ where: { id: interviewId } });
    this.logger.log(
      `Interview ${interviewId} (${interview.status}) deleted by candidate ${candidateId}`,
    );
    return { deleted: true };
  }

  /**
   * Returns all interviews for the given candidate, newest first, each with a
   * lightweight evaluation summary so the dashboard can render scorecard tiles
   * without a follow-up request per row.
   */
  async listByCandidate(candidateId: string): Promise<InterviewListItemDto[]> {
    const interviews = await this.prisma.interview.findMany({
      where: { candidateId },
      include: { evaluation: true },
      orderBy: { createdAt: 'desc' },
    });

    // LIVE_CODING interviews don't produce InterviewEvaluation rows
    // (those are voice-only). Their score lives in CodingSubmission. We
    // fetch the coding score in parallel for every LIVE_CODING row so
    // the dashboard list shows a comparable "Overall" number across
    // both interview types. Voice-specific axes (cvScore /
    // interviewScore) stay null on LIVE_CODING rows because they don't
    // apply — there's no CV cross-reference or speech to score.
    const codingScores = new Map<string, number | null>();
    const codingInterviewIds = interviews
      .filter((i) => i.category === InterviewCategory.LIVE_CODING)
      .map((i) => i.id);
    if (codingInterviewIds.length > 0) {
      const scores = await Promise.all(
        codingInterviewIds.map(async (id) => ({
          id,
          score: await this.codingSubmissions.getInterviewCodingScore(id),
        })),
      );
      for (const s of scores) codingScores.set(s.id, s.score);
    }

    return interviews.map((i) => {
      const isCoding = i.category === InterviewCategory.LIVE_CODING;
      const codingScore = isCoding ? (codingScores.get(i.id) ?? null) : null;

      return {
        id: i.id,
        status: i.status,
        createdAt: i.createdAt,
        // "hasEvaluation" is the boolean the UI uses to decide whether
        // to show a number or "Pending". Broadened in Phase B to mean
        // "this interview has SOME score" — voice or coding. We keep
        // the field name for backward compatibility with the dashboard
        // components that already read it.
        hasEvaluation: isCoding ? codingScore !== null : i.evaluation !== null,
        overallScore: isCoding
          ? codingScore
          : (i.evaluation?.overallScore ?? null),
        // cv/interview channels are voice-specific concepts — stay
        // null on coding rows by design.
        cvScore: isCoding ? null : (i.evaluation?.cvScore ?? null),
        interviewScore: isCoding
          ? null
          : (i.evaluation?.interviewScore ?? null),
        category: i.category,
        discipline: i.discipline,
        specialization: i.specialization,
        difficulty: i.difficulty,
      };
    });
  }

  /**
   * Suggest the next interview difficulty based on the candidate's recent
   * performance. The picker UI uses this to pre-select a level instead of
   * making the candidate guess.
   *
   * Heuristic (keep it simple and explainable; we surface the reason in the
   * UI so candidates trust the recommendation):
   *  - Look at the last 3 evaluated interviews matching `discipline` /
   *    `specialization` if provided, otherwise any technical interview.
   *  - If avg overallScore >= 80 → bump up one level on the seniority
   *    ladder (INTERN → JUNIOR → MID → SENIOR → STAFF; STAFF stays).
   *  - If avg overallScore < 50 → drop one level if not already INTERN.
   *  - Otherwise → keep the most-recent level (the candidate is in their
   *    sweet spot).
   *  - Cold start (no evaluations) → MID, the safe default.
   *
   * @param candidateId  Clerk userId from JWT.
   * @param scope        Optional filter to only consider matching interviews.
   */
  async getSuggestedDifficulty(
    candidateId: string,
    scope: {
      discipline?: Discipline | null;
      specialization?: Specialization | null;
    } = {},
  ): Promise<DifficultySuggestionDto> {
    const recent = await this.prisma.interview.findMany({
      where: {
        candidateId,
        status: InterviewStatus.COMPLETED,
        ...(scope.discipline ? { discipline: scope.discipline } : {}),
        ...(scope.specialization
          ? { specialization: scope.specialization }
          : {}),
        evaluation: { isNot: null },
      },
      include: { evaluation: true },
      orderBy: { createdAt: 'desc' },
      take: 3,
    });

    if (recent.length === 0) {
      return {
        suggested: InterviewDifficulty.MID,
        reason: "We'll start at MID — there's no history yet.",
        basedOnCount: 0,
        averageScore: null,
        previousDifficulty: null,
      };
    }

    const evaluatedRows = recent.filter((r) => r.evaluation !== null) as Array<
      (typeof recent)[number] & {
        evaluation: NonNullable<(typeof recent)[number]['evaluation']>;
      }
    >;

    const avg =
      evaluatedRows.reduce((s, r) => s + r.evaluation.overallScore, 0) /
      evaluatedRows.length;
    const last = evaluatedRows[0]; // most recent
    const lastDifficulty = last.difficulty ?? InterviewDifficulty.MID;

    let suggested = lastDifficulty;
    let reason = `You're holding ${lastDifficulty.toLowerCase()} steady at ${Math.round(avg)}/100. Let's stay here.`;

    if (avg >= 80) {
      suggested = bumpUp(lastDifficulty);
      if (suggested !== lastDifficulty) {
        reason = `Averaging ${Math.round(avg)}/100 across your last ${evaluatedRows.length} ${lastDifficulty.toLowerCase()} session(s). Time to step up to ${suggested.toLowerCase()}.`;
      } else {
        reason = `Averaging ${Math.round(avg)}/100 at ${lastDifficulty.toLowerCase()} — you've already maxed out our difficulty ladder.`;
      }
    } else if (avg < 50) {
      suggested = bumpDown(lastDifficulty);
      if (suggested !== lastDifficulty) {
        reason = `Averaging ${Math.round(avg)}/100 — let's drop to ${suggested.toLowerCase()} to rebuild confidence before stepping back up.`;
      }
    }

    return {
      suggested,
      reason,
      basedOnCount: evaluatedRows.length,
      averageScore: Math.round(avg),
      previousDifficulty: lastDifficulty,
    };
  }

  /**
   * Enqueue the Deep Evaluation pipeline for a finished interview and return
   * immediately. This is the request-path entry point: it does only cheap work
   * (authorise, persist the conversationId, flip status to QUEUED) and hands
   * the slow transcript-fetch + Gemini call to a background worker. The
   * candidate is never blocked on — or stranded by — an overloaded Gemini.
   *
   * Idempotent:
   *   - already COMPLETED      → returns COMPLETED, no re-enqueue
   *   - QUEUED / PROCESSING    → returns current status, no duplicate job
   *   - NOT_STARTED / FAILED   → (re)enqueues and returns QUEUED
   *
   * @param interviewId    UUID of the interview session
   * @param conversationId ElevenLabs conversation ID from the client
   * @param candidateId    Clerk userId of the authenticated caller
   */
  async enqueueEvaluation(
    interviewId: string,
    conversationId: string | null,
    candidateId: string,
  ): Promise<EvaluationStatusDto> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      include: { evaluation: true },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException('You may only evaluate your own interviews');
    }

    // Already scored — nothing to do.
    if (interview.evaluation) {
      return {
        status: EvaluationStatus.COMPLETED,
        error: null,
        attempts: interview.evaluationAttempts,
      };
    }

    // Already in flight — don't double-enqueue.
    if (
      interview.evaluationStatus === EvaluationStatus.QUEUED ||
      interview.evaluationStatus === EvaluationStatus.PROCESSING
    ) {
      return {
        status: interview.evaluationStatus,
        error: null,
        attempts: interview.evaluationAttempts,
      };
    }

    // First attempt sends the conversationId; the retry path omits it, so fall
    // back to the value persisted on the first try.
    const effectiveConversationId = conversationId ?? interview.conversationId;
    if (!effectiveConversationId) {
      throw new BadRequestException(
        'No conversation id available to evaluate this interview',
      );
    }

    // English proficiency is intentionally two-step: first a spoken assessment
    // in the live room, then a written MCQ. Persist the provider conversation id
    // here, but do not queue scoring until the MCQ submit path has the second
    // half of the evidence. This prevents CEFR/rubric scores being inferred
    // from MCQ-only data.
    const englishAttempt =
      interview.englishMcqAttempt as EnglishMcqAttemptPayload | null;
    if (
      interview.category === InterviewCategory.ENGLISH_PROFICIENCY &&
      !englishAttempt?.results?.length
    ) {
      await this.prisma.interview.update({
        where: { id: interviewId },
        data: {
          conversationId: effectiveConversationId,
          evaluationStatus: EvaluationStatus.NOT_STARTED,
          evaluationError: null,
        },
      });

      return {
        status: EvaluationStatus.NOT_STARTED,
        error: null,
        attempts: interview.evaluationAttempts,
      };
    }

    // Fresh request or a retry after FAILED: persist the conversationId,
    // reset the error, mark QUEUED, and hand off to the worker.
    await this.prisma.interview.update({
      where: { id: interviewId },
      data: {
        conversationId: effectiveConversationId,
        evaluationStatus: EvaluationStatus.QUEUED,
        evaluationError: null,
      },
    });
    this.evaluationQueue.enqueue(interviewId);

    return {
      status: EvaluationStatus.QUEUED,
      error: null,
      attempts: interview.evaluationAttempts,
    };
  }

  /** Return the selected AI-usage scenario for a caller-owned interview. */
  async getAiUsageScenario(
    interviewId: string,
    candidateId: string,
  ): Promise<AiUsageScenarioDto> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      select: {
        id: true,
        candidateId: true,
        category: true,
        difficulty: true,
        clerkOrgId: true,
        aiUsageSubmission: true,
      },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You may only view your own AI usage assessment',
      );
    }
    if (interview.category !== InterviewCategory.AI_USAGE) {
      throw new BadRequestException(
        'AI usage scenarios are only available for AI_USAGE interviews',
      );
    }

    const existing =
      interview.aiUsageSubmission as AiUsageSubmissionPayload | null;
    if (existing?.scenario) return existing.scenario;

    const rows = await this.prisma.aiUsageScenario.findMany({
      where: {
        OR: [
          { clerkOrgId: null },
          ...(interview.clerkOrgId
            ? [{ clerkOrgId: interview.clerkOrgId }]
            : []),
        ],
      },
      orderBy: [{ source: 'asc' }, { createdAt: 'asc' }],
    });
    const scenarios = rows
      .map(aiScenarioRowToView)
      .filter((scenario) => scenario.tasks.length > 0);
    return pickAiUsageScenario(interview.id, interview.difficulty, scenarios);
  }

  /** Persist typed AI-usage responses and queue the shared evaluator. */
  async submitAiUsageAssessment(
    interviewId: string,
    candidateId: string,
    responses: Array<{ taskId: string; response: string }>,
  ): Promise<EvaluationStatusDto> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      include: { evaluation: true },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You may only submit your own AI usage assessment',
      );
    }
    if (interview.category !== InterviewCategory.AI_USAGE) {
      throw new BadRequestException(
        'This endpoint only accepts AI_USAGE interviews',
      );
    }
    if (interview.evaluation) {
      return {
        status: EvaluationStatus.COMPLETED,
        error: null,
        attempts: interview.evaluationAttempts,
      };
    }

    const scenario = await this.getAiUsageScenario(interviewId, candidateId);
    const responseByTask = new Map(
      responses.map((response) => [response.taskId, response.response.trim()]),
    );
    const normalizedResponses = scenario.tasks.map((task) => {
      const response = responseByTask.get(task.id);
      if (!response) {
        throw new BadRequestException(`Missing response for task ${task.id}`);
      }
      return { taskId: task.id, response };
    });

    const payload: AiUsageSubmissionPayload = {
      scenario,
      responses: normalizedResponses,
      submittedAt: new Date().toISOString(),
    };

    await this.prisma.interview.update({
      where: { id: interviewId },
      data: {
        status: InterviewStatus.IN_PROGRESS,
        aiUsageSubmission: payload as unknown as Prisma.InputJsonValue,
        evaluationStatus: EvaluationStatus.QUEUED,
        evaluationError: null,
      },
    });
    this.evaluationQueue.enqueue(interviewId);
    return {
      status: EvaluationStatus.QUEUED,
      error: null,
      attempts: interview.evaluationAttempts,
    };
  }

  /** Return the deterministic MCQ set for a caller-owned English interview. */
  async getEnglishMcqQuestions(
    interviewId: string,
    candidateId: string,
  ): Promise<EnglishMcqQuestionSetDto> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      select: {
        id: true,
        candidateId: true,
        category: true,
        difficulty: true,
        clerkOrgId: true,
        conversationId: true,
        englishMcqAttempt: true,
      },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You may only view your own English assessment',
      );
    }
    if (interview.category !== InterviewCategory.ENGLISH_PROFICIENCY) {
      throw new BadRequestException(
        'English MCQs are only available for ENGLISH_PROFICIENCY interviews',
      );
    }
    if (!interview.conversationId) {
      throw new BadRequestException(
        'Complete the spoken English assessment before opening the MCQ section',
      );
    }

    const existing =
      interview.englishMcqAttempt as EnglishMcqAttemptPayload | null;
    if (existing?.questions?.length) {
      return { questions: existing.questions };
    }

    const rows = await this.prisma.englishMcqQuestion.findMany({
      where: {
        OR: [
          { clerkOrgId: null },
          ...(interview.clerkOrgId
            ? [{ clerkOrgId: interview.clerkOrgId }]
            : []),
        ],
      },
      orderBy: [{ source: 'asc' }, { createdAt: 'asc' }],
    });
    const questions = pickEnglishQuestions(
      interview.id,
      interview.difficulty,
      rows.map(englishQuestionRowToView),
    );
    return {
      questions: questions.map((question) => ({
        id: question.id,
        prompt: question.prompt,
        options: question.options,
        skill: question.skill,
        difficulty: question.difficulty,
      })),
    };
  }

  /** Auto-grade the English MCQ attempt and queue the combined evaluator. */
  async submitEnglishMcqAttempt(
    interviewId: string,
    candidateId: string,
    answers: Array<{ questionId: string; selectedIndex: number }>,
  ): Promise<EnglishMcqAttemptResponseDto> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      include: { evaluation: true },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You may only submit your own English assessment',
      );
    }
    if (interview.category !== InterviewCategory.ENGLISH_PROFICIENCY) {
      throw new BadRequestException(
        'This endpoint only accepts ENGLISH_PROFICIENCY interviews',
      );
    }
    if (!interview.conversationId) {
      throw new BadRequestException(
        'Complete the spoken English assessment before submitting the MCQ section',
      );
    }
    if (interview.evaluation) {
      const existing =
        interview.englishMcqAttempt as EnglishMcqAttemptPayload | null;
      return {
        score: existing?.score ?? 0,
        correctCount: existing?.correctCount ?? 0,
        totalCount: existing?.totalCount ?? 0,
        results: existing?.results ?? [],
      };
    }

    const rows = await this.prisma.englishMcqQuestion.findMany({
      where: {
        OR: [
          { clerkOrgId: null },
          ...(interview.clerkOrgId
            ? [{ clerkOrgId: interview.clerkOrgId }]
            : []),
        ],
      },
      orderBy: [{ source: 'asc' }, { createdAt: 'asc' }],
    });
    const questions = pickEnglishQuestions(
      interview.id,
      interview.difficulty,
      rows.map(englishQuestionRowToView),
    );
    const attempt = gradeEnglishMcqAttempt(questions, answers);

    await this.prisma.interview.update({
      where: { id: interviewId },
      data: {
        status: InterviewStatus.IN_PROGRESS,
        englishMcqAttempt: attempt as unknown as Prisma.InputJsonValue,
        evaluationStatus: EvaluationStatus.QUEUED,
        evaluationError: null,
      },
    });
    this.evaluationQueue.enqueue(interviewId);

    return {
      score: attempt.score,
      correctCount: attempt.correctCount,
      totalCount: attempt.totalCount,
      results: attempt.results,
    };
  }

  /**
   * Background worker body — runs OFF the request path, invoked by
   * EvaluationQueueService. Does the slow work (transcript poll + Gemini) with
   * bounded retries + exponential backoff, then lands the row in COMPLETED or
   * FAILED. Idempotent: returns early if an evaluation already exists, so a
   * restart-recovery re-enqueue is harmless.
   *
   * Never throws — failures are recorded on the row so the candidate's results
   * page can surface a precise message and a Retry button.
   */
  async processEvaluation(interviewId: string): Promise<void> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      include: { evaluation: true },
    });
    if (!interview) {
      this.logger.error(`processEvaluation: interview ${interviewId} vanished`);
      return;
    }
    // Idempotency — another path (or a prior run) already produced the score.
    if (interview.evaluation) {
      if (interview.evaluationStatus !== EvaluationStatus.COMPLETED) {
        await this.prisma.interview.update({
          where: { id: interviewId },
          data: { evaluationStatus: EvaluationStatus.COMPLETED },
        });
      }
      return;
    }
    const isTyped = isTypedEvaluationCategory(interview.category);
    if (!isTyped && !interview.conversationId) {
      await this.markEvaluationFailed(
        interviewId,
        'No conversation id on record — cannot fetch the transcript.',
      );
      return;
    }

    await this.prisma.interview.update({
      where: { id: interviewId },
      data: { evaluationStatus: EvaluationStatus.PROCESSING },
    });

    try {
      if (isTyped) {
        await this.runSyntheticEvaluationWithRetries(interview);
      } else {
        await this.runEvaluationWithRetries(
          interview,
          interview.conversationId as string,
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unknown evaluation error';
      this.logger.error(
        `Evaluation for interview ${interviewId} failed after retries: ${message}`,
      );
      // Surface terminal evaluation failures to Sentry. They're caught +
      // recorded on the row (never rethrown), so the global filter won't see
      // them — capture explicitly so the failure is observable in prod.
      Sentry.captureException(err, {
        tags: { area: 'evaluation' },
        extra: { interviewId },
      });
      await this.markEvaluationFailed(interviewId, message);
    }
  }

  /**
   * The actual transcript-fetch + Gemini + persist, retried with exponential
   * backoff. Each attempt bumps `evaluationAttempts`. A P2002 (a concurrent
   * writer beat us to the row) is treated as success.
   */
  private async runEvaluationWithRetries(
    interview: Interview,
    conversationId: string,
  ): Promise<void> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_EVALUATION_ATTEMPTS; attempt++) {
      await this.prisma.interview.update({
        where: { id: interview.id },
        data: { evaluationAttempts: { increment: 1 } },
      });
      try {
        await this.runAndPersistEvaluation(interview, conversationId);
        return;
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          // Someone else persisted it concurrently — that's a success.
          await this.prisma.interview.update({
            where: { id: interview.id },
            data: { evaluationStatus: EvaluationStatus.COMPLETED },
          });
          return;
        }
        lastError = error;
        this.logger.warn(
          `Evaluation attempt ${attempt}/${MAX_EVALUATION_ATTEMPTS} for ` +
            `interview ${interview.id} failed: ${
              error instanceof Error ? error.message : String(error)
            }`,
        );
        if (attempt < MAX_EVALUATION_ATTEMPTS) {
          // Exponential backoff: 3s, 6s, 12s … gives Gemini time to recover.
          await this.sleep(EVALUATION_RETRY_BASE_MS * 2 ** (attempt - 1));
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('Evaluation failed');
  }

  /**
   * Retry wrapper for typed assessments. It mirrors the voice evaluation retry
   * contract, but the transcript is synthesized from persisted candidate input
   * instead of fetched from ElevenLabs.
   */
  private async runSyntheticEvaluationWithRetries(
    interview: Interview,
  ): Promise<void> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_EVALUATION_ATTEMPTS; attempt++) {
      await this.prisma.interview.update({
        where: { id: interview.id },
        data: { evaluationAttempts: { increment: 1 } },
      });
      try {
        await this.runAndPersistSyntheticEvaluation(interview);
        return;
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          await this.prisma.interview.update({
            where: { id: interview.id },
            data: { evaluationStatus: EvaluationStatus.COMPLETED },
          });
          return;
        }
        lastError = error;
        this.logger.warn(
          `Typed evaluation attempt ${attempt}/${MAX_EVALUATION_ATTEMPTS} for ` +
            `interview ${interview.id} failed: ${
              error instanceof Error ? error.message : String(error)
            }`,
        );
        if (attempt < MAX_EVALUATION_ATTEMPTS) {
          await this.sleep(EVALUATION_RETRY_BASE_MS * 2 ** (attempt - 1));
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('Typed evaluation failed');
  }

  /** One evaluation attempt: poll transcript, call Gemini, persist scorecard. */
  private async runAndPersistEvaluation(
    interview: Interview,
    conversationId: string,
  ): Promise<void> {
    // EVAL_FAKE short-circuits the external ElevenLabs transcript fetch so the
    // deterministic E2E path never depends on the real voice API. Gated by env
    // (default off) and paired with `fakeEvaluatorResult`. Never enable in prod.
    const conversation =
      process.env.EVAL_FAKE === '1'
        ? fakeConversationSummary(conversationId)
        : await this.elevenlabs.waitForFinalTranscript(conversationId);

    await this.runAndPersistConversationEvaluation(
      interview,
      conversation,
      conversationId,
    );
  }

  /** One typed evaluation attempt: build a synthetic transcript and persist. */
  private async runAndPersistSyntheticEvaluation(
    interview: Interview,
  ): Promise<void> {
    const conversation = await this.buildSyntheticConversation(interview);
    await this.runAndPersistConversationEvaluation(
      interview,
      conversation,
      conversation.conversation_id,
    );
  }

  /** Build a transcript-compatible artifact for non-voice assessment types. */
  private async buildSyntheticConversation(
    interview: Interview,
  ): Promise<ConversationSummary> {
    if (interview.category === InterviewCategory.AI_USAGE) {
      const submission =
        interview.aiUsageSubmission as AiUsageSubmissionPayload | null;
      if (!submission?.scenario || !submission.responses?.length) {
        throw new Error('AI usage submission is missing candidate responses.');
      }
      return buildAiUsageConversationSummary(interview.id, submission);
    }

    if (interview.category === InterviewCategory.ENGLISH_PROFICIENCY) {
      const attempt =
        interview.englishMcqAttempt as EnglishMcqAttemptPayload | null;
      if (!attempt?.results?.length) {
        throw new Error('English MCQ attempt is missing candidate answers.');
      }
      const spokenConversation = interview.conversationId
        ? process.env.EVAL_FAKE === '1'
          ? fakeConversationSummary(interview.conversationId)
          : await this.elevenlabs.waitForFinalTranscript(
              interview.conversationId,
            )
        : null;
      return buildEnglishMcqConversationSummary(
        interview.id,
        attempt,
        spokenConversation,
      );
    }

    throw new Error(`Unsupported typed category ${interview.category}`);
  }

  /** Shared evaluator + persistence path for real and synthetic transcripts. */
  private async runAndPersistConversationEvaluation(
    interview: Interview,
    conversation: ConversationSummary,
    conversationId: string,
  ): Promise<void> {
    const candidate = await this.prisma.user.findUnique({
      where: { id: interview.candidateId },
      include: EVALUATOR_PROFILE_INCLUDE,
    });
    if (!candidate) {
      throw new NotFoundException(
        `Candidate ${interview.candidateId} not found`,
      );
    }

    const visualAnalysis = (await this.platformSettings.isVisualAffectEnabled())
      ? await this.visualSignals.summarize(interview.id)
      : null;
    const result = await this.runEvaluator(candidate, conversation, {
      category: interview.category,
      discipline: interview.discipline,
      specialization: interview.specialization,
      difficulty: interview.difficulty,
      targetJobDescription: interview.targetJobDescription ?? null,
      visualAnalysis,
    });

    const deliveryMetrics = computeDeliveryMetrics(conversation.transcript);
    const englishAttempt =
      interview.englishMcqAttempt as EnglishMcqAttemptPayload | null;
    const proficiencyLevel =
      interview.category === InterviewCategory.ENGLISH_PROFICIENCY
        ? cefrLevelFromScore(
            Math.round(
              (result.interviewScore + (englishAttempt?.score ?? 0)) / 2,
            ),
          )
        : null;

    const saved = await this.prisma.interviewEvaluation.create({
      data: {
        interviewId: interview.id,
        cvScore: result.cvScore,
        interviewScore: result.interviewScore,
        overallScore: result.overallScore,
        pros: result.pros,
        cons: result.cons,
        cvDiscrepancies: result.cvDiscrepancies,
        hiddenStrengths: result.hiddenStrengths,
        detailedFeedback: result.detailedFeedback,
        skillRatings: result.skillRatings as unknown as Prisma.InputJsonValue,
        questionFeedback:
          result.questionFeedback as unknown as Prisma.InputJsonValue,
        proficiencyLevel,
        deliveryScore: deliveryMetrics.score,
        deliveryMetrics: deliveryMetrics as unknown as Prisma.InputJsonValue,
        ...(visualAnalysis
          ? {
              visualConfidenceScore:
                visualAnalysis.candidateAnswering?.confidenceScore ??
                visualAnalysis.overall.confidenceScore,
              visualAnalysis:
                visualAnalysis as unknown as Prisma.InputJsonValue,
            }
          : {}),
      },
    });

    await this.prisma.interview.update({
      where: { id: interview.id },
      data: {
        status: InterviewStatus.COMPLETED,
        evaluationStatus: EvaluationStatus.COMPLETED,
        evaluationError: null,
        conversationId,
      },
    });

    // Live-push the terminal status so the candidate's "scoring…" page can
    // advance instantly instead of waiting for its next REST poll. The poll
    // stays as the fallback when no socket is connected.
    this.notifications.emitInterviewStatus(interview.candidateId, {
      interviewId: interview.id,
      status: InterviewStatus.COMPLETED,
      evaluationStatus: EvaluationStatus.COMPLETED,
    });

    // Self-practice scorecards are candidate-owned: notify them their results
    // are ready with a deep link. Recruiter-flow runs (jobId set) are owned by
    // the recruiter — we deliberately skip the in-app score notification there
    // to mirror the neutral candidate email the sequential flow sends.
    if (!interview.jobId) {
      await this.notifications.notify({
        userId: interview.candidateId,
        type: 'EVALUATION_READY',
        title: 'Your scorecard is ready',
        body: `Your interview was scored ${saved.overallScore}/100. Open it for full feedback.`,
        link: `/interview/${interview.id}/results`,
      });
    }

    this.logger.log(
      `Evaluation saved for interview ${interview.id} (overall=${saved.overallScore})`,
    );
  }

  /** Record a terminal evaluation failure with a candidate-facing message. */
  private async markEvaluationFailed(
    interviewId: string,
    message: string,
  ): Promise<void> {
    const row = await this.prisma.interview.update({
      where: { id: interviewId },
      data: {
        evaluationStatus: EvaluationStatus.FAILED,
        evaluationError: message.slice(0, 500),
      },
    });
    // Push the failure so the candidate's "scoring…" page can surface the
    // Retry affordance immediately rather than after its poll budget expires.
    this.notifications.emitInterviewStatus(row.candidateId, {
      interviewId,
      status: row.status,
      evaluationStatus: EvaluationStatus.FAILED,
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Read the detached-evaluation status for the caller's interview. The
   * results page polls this to show a "scoring…" state, then either the
   * scorecard (COMPLETED) or a Retry affordance (FAILED).
   */
  async getEvaluationStatus(
    interviewId: string,
    candidateId: string,
  ): Promise<EvaluationStatusDto> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      select: {
        candidateId: true,
        evaluationStatus: true,
        evaluationError: true,
        evaluationAttempts: true,
      },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You may only view your own evaluation status',
      );
    }
    return {
      status: interview.evaluationStatus,
      error: interview.evaluationError,
      attempts: interview.evaluationAttempts,
    };
  }

  /**
   * Returns the persisted evaluation for an interview, or 404 if none exists.
   * The caller must own the interview.
   */
  async getEvaluation(
    interviewId: string,
    candidateId: string,
  ): Promise<EvaluationResponseDto> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      include: { evaluation: true },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException('You may only view your own evaluations');
    }
    if (!interview.evaluation) {
      throw new NotFoundException(
        `No evaluation found for interview ${interviewId}`,
      );
    }
    return this.toEvaluationDto(interview.evaluation);
  }

  /**
   * Returns the strict whitelist of public-shareable evaluation data for a
   * given interview. **No authentication is required** — the share URL is
   * publicly accessible by design (the candidate posts it on LinkedIn).
   *
   * Only ever exposes scores + topic + difficulty — never CV text, weaknesses,
   * red flags, transcripts, or any candidate identifier.
   */
  async findPublic(interviewId: string): Promise<PublicInterviewDto> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      include: { evaluation: true },
    });
    if (!interview || !interview.evaluation) {
      throw new NotFoundException(
        `No published evaluation for interview ${interviewId}`,
      );
    }

    const dto = new PublicInterviewDto();
    dto.id = interview.id;
    dto.overallScore = interview.evaluation.overallScore;
    dto.cvScore = interview.evaluation.cvScore;
    dto.interviewScore = interview.evaluation.interviewScore;
    dto.category = interview.category;
    dto.discipline = interview.discipline;
    dto.specialization = interview.specialization;
    dto.difficulty = interview.difficulty;
    dto.evaluatedAt = interview.evaluation.createdAt;
    return dto;
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  /**
   * Calls Gemini with the candidate context + transcript and returns a parsed
   * evaluator result. Uses Gemini structured-output (`responseSchema`) for
   * deterministic shape — no ad-hoc parsing.
   */
  private async runEvaluator(
    candidate: Prisma.UserGetPayload<{
      include: typeof EVALUATOR_PROFILE_INCLUDE;
    }>,
    conversation: ConversationSummary,
    sessionContext: {
      category: Interview['category'];
      discipline: Interview['discipline'];
      specialization: Interview['specialization'];
      difficulty: Interview['difficulty'];
      targetJobDescription: string | null;
      visualAnalysis: VisualSignalSummary | null;
    },
  ): Promise<EvaluatorResult> {
    if (process.env.EVAL_FAKE === '1') {
      return fakeEvaluatorResult(skillRubricFor(sessionContext.category));
    }
    if (!this.evaluatorModel) {
      throw new InternalServerErrorException(
        'GOOGLE_GEMINI_API_KEY is not configured',
      );
    }

    const transcriptText = (conversation.transcript ?? [])
      .filter((m) => m.message && m.message.trim().length > 0)
      .map((m) => {
        const timestamp =
          typeof m.time_in_call_secs === 'number'
            ? `[${Math.round(m.time_in_call_secs)}s] `
            : '';
        return `${timestamp}${m.role === 'agent' ? 'INTERVIEWER' : 'CANDIDATE'}: ${m.message}`;
      })
      .join('\n');

    const profileSummary = JSON.stringify(
      {
        targetRole: candidate.targetRole,
        experienceLevel: candidate.experienceLevel,
        techStack: candidate.techStack,
        bio: candidate.bio,
        githubUrl: candidate.githubUrl,
        education: candidate.education.map((e) => ({
          school: e.school,
          degree: e.degree,
          fieldOfStudy: e.fieldOfStudy,
          startDate: e.startDate,
          endDate: e.endDate,
        })),
        experiences: candidate.experiences.map((x) => ({
          company: x.company,
          role: x.role,
          startDate: x.startDate,
          endDate: x.endDate,
          description: x.description,
        })),
        projects: candidate.projects.map((p) => ({
          name: p.name,
          role: p.role,
          description: p.description,
        })),
      },
      null,
      2,
    );

    const hasFraming =
      sessionContext.category != null ||
      sessionContext.discipline != null ||
      sessionContext.specialization != null;
    const sessionFraming = hasFraming
      ? `\nThe candidate sat a ${formatTaxonomyForPrompt(sessionContext.category, sessionContext.discipline, sessionContext.specialization)} interview at the ${sessionContext.difficulty?.toLowerCase() ?? 'unspecified'} level — calibrate every score and piece of feedback against that bar (e.g. a SENIOR candidate should be expected to reason about trade-offs and edge cases, not just recall facts; a STAFF candidate should also be evaluated on system-level reasoning and influence).`
      : '';

    // JD block — only present when the candidate pasted one on the picker.
    // When present, it materially changes scoring: a strong demonstration
    // of skills the JD demands carries more weight than equally strong
    // demonstration of skills the role doesn't actually require.
    const jdFraming = sessionContext.targetJobDescription
      ? `\nThe candidate is preparing for THIS specific role:\n${fenceUntrusted(
          'JOB DESCRIPTION',
          sessionContext.targetJobDescription,
          4000,
        )}\nWhen scoring:\n  - Skills the JD requires + candidate demonstrated → weighted heavily into interviewScore + overallScore.\n  - Skills the JD requires + candidate did NOT demonstrate → flag as the most important weakness in cons / detailedFeedback.\n  - Skills on the CV but NOT in the JD → relevant for cvScore only, do not over-weight in interviewScore.`
      : '';

    const visualFraming = sessionContext.visualAnalysis
      ? `\nVISUAL DELIVERY SIGNALS (camera-derived, no raw video stored):\n${fenceUntrusted(
          'VISUAL SIGNAL SUMMARY',
          JSON.stringify(sessionContext.visualAnalysis, null, 2),
          5000,
        )}\nUse these visual signals only as supporting evidence. They are probabilistic observations, not psychological diagnosis, and must never be treated as an automated hiring decision. When a candidate-answering window shows high nervousness or low confidence near an interviewer question timestamp, mention it only if the transcript or delivery also supports uncertainty, such as hesitation, weak structure, evasive phrasing, or correction loops. Do not infer protected traits, health status, or emotion beyond interview-delivery language such as "you appeared uncertain", "you looked composed", or "visual delivery was hard to assess because camera coverage was low".`
      : '\nNo usable camera-derived visual delivery signals were available. Do not speculate about facial expression, confidence, nervousness, gaze, or emotion.';

    // Category-specific scoring lens. The default scoring guidance below
    // is written in technical-interview terms ("technical depth"); for a
    // behavioural or system-design interview that axis is wrong, so we
    // steer interviewScore toward the competencies the category actually
    // tests. Empty for TECHNICAL / LIVE_CODING — the default guidance fits.
    const categoryScoringLens =
      sessionContext.category === InterviewCategory.HR
        ? '\nThis was a BEHAVIOURAL (HR) interview. Score interviewScore on communication clarity, structured storytelling (STAR), demonstrated ownership, collaboration, self-awareness and handling of conflict or ambiguity — NOT on technical depth. A candidate who tells specific, well-structured stories about real situations and is candid about what they would do differently should score highly.'
        : sessionContext.category === InterviewCategory.SYSTEM_DESIGN
          ? '\nThis was a SYSTEM-DESIGN interview. Score interviewScore on requirements gathering, architectural reasoning, trade-off analysis, and handling of scale and failure modes — not on coding minutiae or trivia recall.'
          : sessionContext.category === InterviewCategory.AI_USAGE
            ? '\nThis was an AI USAGE / PROMPT-AUTHORING assessment. Score interviewScore on how well the candidate framed the task for an AI assistant: clear problem context, constraints, expected output, decomposition, iteration strategy, validation/tests, and awareness of where human review is still required. Do NOT reward vague "write code for me" prompts that skip requirements, safety, review, or verification.'
            : sessionContext.category === InterviewCategory.ENGLISH_PROFICIENCY
              ? '\nThis was an ENGLISH PROFICIENCY assessment. Score interviewScore on spoken clarity, grammar, vocabulary, fluency, comprehension and professional technical communication. The transcript may include an MCQ section; treat MCQ correctness as supporting evidence for written accuracy. Do NOT score software-engineering depth except where it affects clarity of technical English.'
              : '';

    // Per-category skill rubric — the fixed radar axes the evaluator
    // must score. Listed in the prompt so Gemini uses the exact labels.
    const skillRubric = skillRubricFor(sessionContext.category);
    const seniorityWord =
      sessionContext.difficulty?.toLowerCase() ?? 'expected';
    const skillRatingsBlock = `SKILL RATINGS (the skillRatings array):
Rate the candidate on EVERY one of these ${skillRubric.length} competencies from 0-100, then give a one-sentence, second-person \`summary\` for each. Use the exact \`skill\` label shown. Score against the ${seniorityWord} bar — a genuinely strong answer at that level sits around 75-90; reserve 90+ for exceptional, and score low when a competency was barely shown.
${skillRubric.map((r) => `  - ${r.skill}: ${r.description}`).join('\n')}`;

    // Category-specific reframing for the per-question fields. The
    // generic descriptions below the `Per-question coaching` block are
    // written in technical-interview terms ("cause → effect, trade-off,
    // example") which read awkward on a behavioural transcript. This
    // override is inlined right after those descriptions so the model
    // reads it before it starts generating, and it leaves the schema
    // shape untouched (same fields, different semantics per category).
    const questionFeedbackCategoryNote =
      sessionContext.category === InterviewCategory.HR
        ? `\n\nFOR THIS BEHAVIOURAL (HR) INTERVIEW, reframe the per-question fields as follows (the field names stay the same, but the semantics change):
    - suggestedAnswer: a STAR-shaped rewrite — Situation, Task, Action, Result. A concrete situation, what THE CANDIDATE personally did (not what "the team" did), and the measurable outcome. NEVER a code or architecture rewrite — this is a behavioural answer.
    - exampleToStandOut: a specific real-life situation from the candidate's CV experiences (a project, a conflict, a leadership moment, mentoring) they could have referenced. Empty string when nothing obvious from their CV maps to the question.
    - feedback: comment on storytelling structure (was it STAR-shaped?), ownership ("I" vs "we"), specificity vs hypotheticals ("I would usually…"), and self-awareness — never on technical correctness.`
        : sessionContext.category === InterviewCategory.SYSTEM_DESIGN
          ? `\n\nFOR THIS SYSTEM-DESIGN INTERVIEW, reframe the per-question fields as follows:
    - suggestedAnswer: an architectural rewrite — components, data flow, scaling boundaries, trade-offs, failure modes. Not code-level details.
    - exampleToStandOut: a system or design pattern from the candidate's CV projects that maps to the question.
    - feedback: comment on requirements framing, trade-off reasoning, and failure-mode anticipation.`
          : sessionContext.category === InterviewCategory.AI_USAGE
            ? `\n\nFOR THIS AI USAGE ASSESSMENT, reframe the per-question fields as follows:
    - suggestedAnswer: an improved prompt or prompt sequence the candidate should have written, including role, context, constraints, expected output, iteration and validation.
    - exampleToStandOut: a concrete project or debugging context from the candidate's CV they could have included to give the assistant better grounding.
    - feedback: comment on prompt specificity, missing context, human review boundaries, test/verification requests and whether the candidate would guide the AI effectively.`
            : sessionContext.category === InterviewCategory.ENGLISH_PROFICIENCY
              ? `\n\nFOR THIS ENGLISH PROFICIENCY ASSESSMENT, reframe the per-question fields as follows:
    - suggestedAnswer: a natural, professional English rewrite of the candidate's spoken or written answer.
    - exampleToStandOut: a phrase, structure, or vocabulary choice that would make the answer clearer in a technical interview.
    - feedback: comment on grammar, vocabulary, fluency, comprehension and clarity. Mention pronunciation only when the transcript/delivery evidence supports it.`
              : '';

    const prompt = `You are a senior engineering hiring manager conducting a deep post-interview evaluation.

${UNTRUSTED_INPUT_DIRECTIVE}
${sessionFraming}${jdFraming}${visualFraming}${categoryScoringLens}
Your job is to synthesize ${sessionContext.targetJobDescription ? 'four' : 'three'} independent signals into a single scorecard:
  1. The candidate's declared PROFILE (self-reported: target role, tech stack, experience)
  2. The candidate's parsed CV TEXT (what they put on paper)
  3. The INTERVIEW TRANSCRIPT (what they actually demonstrated)${sessionContext.targetJobDescription ? '\n  4. The JOB DESCRIPTION above (what the role actually demands)' : ''}

Critically, cross-reference the CV against the transcript. Call out:
  - DISCREPANCIES: claims on the CV the candidate could not back up in the interview.
  - HIDDEN STRENGTHS: positive qualities visible in the interview that the CV undersells.

Scoring guidance (0-100):
  - cvScore: strength of the CV alone (relevance, clarity, depth)
  - interviewScore: the candidate's in-interview performance (communication, technical depth, problem-solving)
  - overallScore: weighted blend; penalise hard for major CV discrepancies

${skillRatingsBlock}

Per-question coaching (questionFeedback array — THIS IS THE MOST IMPORTANT SECTION):
  Walk the transcript turn-by-turn. For each substantive INTERVIEWER question
  that the candidate attempted to answer, emit ONE entry in questionFeedback.
  Skip greetings, acknowledgements ("ok", "got it"), and the closing wrap-up.
  Aim for 4-10 entries on a typical interview; fewer is fine if the
  conversation was short. Each entry must contain:
    - question: the interviewer's question, paraphrased to one tight sentence.
    - candidateAnswer: 1-2 sentences faithfully summarising what the candidate
      actually said. Do not embellish or score here, just report.
    - feedback: 1-3 sentences explaining what was strong, what was weak,
      what was missing, or what was confused. Cite specifics from THEIR
      answer — never generic platitudes.
    - suggestedAnswer: a model rewrite of how a strong candidate at this
      seniority level would have answered the SAME question. Concrete,
      structured (cause → effect, trade-off, example), 2-4 sentences. This
      is the "you should have said this instead" payload — make it
      genuinely useful, not just "you should have been more detailed".
    - exampleToStandOut: an OPTIONAL concrete anecdote or example the
      candidate could have invoked to make the answer memorable — pull
      from their own CV/projects/experiences when possible
      ("when you migrated AvukatJET to React you could have mentioned
      X..."). Empty string "" if nothing obvious applies.
    - strength: "strong" if the answer was solid, "adequate" if it passed
      but was unremarkable, "weak" if it missed the mark or revealed a
      knowledge gap.${questionFeedbackCategoryNote}

All feedback (top-level and per-question) must be written directly to the
candidate in the second person ("you said…", "you could have…"), be
concrete, and cite specific moments. Never write "the candidate" — write
"you".

Return only the JSON object defined by the response schema.

== CANDIDATE PROFILE (declared) ==
${fenceUntrusted('CANDIDATE PROFILE', profileSummary)}

== CV TEXT (parsed from uploaded resume) ==
${fenceUntrusted(
  'CANDIDATE CV',
  candidate.cvText ??
    '(No CV on file — base cvScore on the declared profile only.)',
)}

== INTERVIEW TRANSCRIPT ==
${fenceUntrusted(
  'INTERVIEW TRANSCRIPT',
  transcriptText ||
    '(Transcript was empty — note this in feedback and score interviewScore low.)',
  48000,
)}`;

    // Gemini routinely 503s when the public model is under high load
    // ("This model is currently experiencing high demand"). Those errors
    // are transient — typically clearing within seconds — so we retry
    // with exponential backoff before giving up. Non-transient errors
    // (4xx other than 429, malformed prompt, etc.) fail fast.
    try {
      const raw = await callGeminiWithRetry(
        () => this.evaluatorModel!.generateContent(prompt),
        this.logger,
      );
      if (!raw) {
        throw new InternalServerErrorException(
          'Gemini returned an empty response',
        );
      }
      return JSON.parse(raw) as EvaluatorResult;
    } catch (error) {
      if (error instanceof InternalServerErrorException) throw error;
      this.logger.error('Gemini evaluation call failed', error);
      // Surface a candidate-facing message that hints at retry, not a
      // generic "engine failure" — we want them to click "try again" not
      // file a support ticket.
      throw new InternalServerErrorException(
        'Evaluation engine is busy right now. Please retry in a moment.',
      );
    }
  }

  /** Maps a Prisma Interview model to the outbound InterviewResponseDto. */
  /**
   * Public so other modules (e.g. DailyChallengeService) can return the
   * canonical DTO shape without re-implementing the mapping. Treat as
   * read-only — never mutate the input.
   */
  toResponseDto(interview: Interview): InterviewResponseDto {
    const dto = new InterviewResponseDto();
    dto.id = interview.id;
    dto.candidateId = interview.candidateId;
    dto.jobId = interview.jobId;
    dto.status = interview.status;
    dto.category = interview.category;
    dto.discipline = interview.discipline;
    dto.specialization = interview.specialization;
    dto.difficulty = interview.difficulty;
    dto.targetRoleOverride = interview.targetRoleOverride;
    dto.seniorityOverride = interview.seniorityOverride;
    dto.techStackOverride = interview.techStackOverride;
    dto.languageOverride = interview.languageOverride;
    dto.practiceQuestion = interview.practiceQuestion ?? null;
    dto.practiceQuestionSourceInterviewId =
      interview.practiceQuestionSourceInterviewId ?? null;
    dto.targetJobDescription = interview.targetJobDescription ?? null;
    dto.customInstructions = interview.customInstructions ?? null;
    // Cast through unknown — Prisma types `Json?` columns as
    // `Prisma.JsonValue | null`, but we know the structural shape.
    dto.generatedPlan = (interview.generatedPlan ??
      null) as GeneratedInterviewPlanDto | null;
    // Sequential-flow context: lets the live-session pages decide
    // whether to route Back / "Next" actions to /interview/sequential/[id]
    // instead of /dashboard.
    dto.sequentialInterviewId = interview.sequentialInterviewId ?? null;
    dto.sequentialStage =
      (interview.sequentialStage as
        | 'hr'
        | 'technical'
        | 'ai_usage'
        | 'english'
        | 'coding'
        | null) ?? null;
    dto.selectedProblemIds = interview.selectedProblemIds;
    dto.aiUsageSubmission = (interview.aiUsageSubmission ?? null) as Record<
      string,
      unknown
    > | null;
    dto.englishMcqAttempt = (interview.englishMcqAttempt ?? null) as Record<
      string,
      unknown
    > | null;
    dto.hasConversation = Boolean(interview.conversationId);
    dto.createdAt = interview.createdAt;
    return dto;
  }

  /** Maps a Prisma InterviewEvaluation to the outbound DTO. */
  private toEvaluationDto(evalRow: InterviewEvaluation): EvaluationResponseDto {
    const dto = new EvaluationResponseDto();
    dto.id = evalRow.id;
    dto.interviewId = evalRow.interviewId;
    dto.cvScore = evalRow.cvScore;
    dto.interviewScore = evalRow.interviewScore;
    dto.overallScore = evalRow.overallScore;
    dto.pros = evalRow.pros;
    dto.cons = evalRow.cons;
    dto.cvDiscrepancies = evalRow.cvDiscrepancies;
    dto.hiddenStrengths = evalRow.hiddenStrengths;
    dto.detailedFeedback = evalRow.detailedFeedback;
    // `questionFeedback` is `Json?` in Prisma — cast back to our typed shape.
    // Legacy rows produced before this column existed will be null; the
    // frontend renders the per-question section only when this is a
    // non-empty array.
    dto.questionFeedback = (evalRow.questionFeedback ?? null) as
      | QuestionFeedback[]
      | null;
    // Delivery channel — null on legacy rows, structured object on new ones.
    dto.deliveryScore = evalRow.deliveryScore ?? null;
    dto.deliveryMetrics = (evalRow.deliveryMetrics ??
      null) as DeliveryMetrics | null;
    dto.visualConfidenceScore = evalRow.visualConfidenceScore ?? null;
    dto.visualAnalysis = (evalRow.visualAnalysis ??
      null) as VisualSignalSummary | null;
    dto.proficiencyLevel = evalRow.proficiencyLevel ?? null;
    // Per-skill radar ratings — null on legacy rows; the frontend hides
    // the radar chart when this is null or empty.
    dto.skillRatings = (evalRow.skillRatings ?? null) as SkillRating[] | null;
    dto.createdAt = evalRow.createdAt;
    return dto;
  }
}

/**
 * Difficulty ladder helpers used by `getSuggestedDifficulty`. Kept at module
 * scope (not class methods) because they're pure mappings — testing them in
 * isolation is easier this way and they don't need `this`.
 */
// Seniority ladder used by the adaptive-difficulty suggester. Order matters:
// `bumpUp(MID)` should land on SENIOR, not skip to STAFF. We keep the
// ordering as a single source of truth so the helpers can't drift.
const SENIORITY_LADDER: InterviewDifficulty[] = [
  InterviewDifficulty.INTERN,
  InterviewDifficulty.JUNIOR,
  InterviewDifficulty.MID,
  InterviewDifficulty.SENIOR,
  InterviewDifficulty.STAFF,
];

function bumpUp(d: InterviewDifficulty): InterviewDifficulty {
  const i = SENIORITY_LADDER.indexOf(d);
  if (i < 0 || i === SENIORITY_LADDER.length - 1) return d;
  return SENIORITY_LADDER[i + 1];
}

function bumpDown(d: InterviewDifficulty): InterviewDifficulty {
  const i = SENIORITY_LADDER.indexOf(d);
  if (i <= 0) return SENIORITY_LADDER[0];
  return SENIORITY_LADDER[i - 1];
}

/**
 * HTTP statuses we treat as transient when calling Gemini.
 *  - 429: rate-limit; the SDK doesn't include a Retry-After we can use, so
 *         we just back off ourselves.
 *  - 500/502/503/504: backend / overload errors. The "high demand" 503 is
 *         the most common one in practice — Google's public Gemini tier
 *         throttles aggressively during US peak hours.
 */
const TRANSIENT_GEMINI_STATUSES = new Set([429, 500, 502, 503, 504]);

/**
 * Tunables for the Gemini retry loop. Exposed via env so production can
 * dial them up if the public tier gets even slower without a redeploy.
 */
function readGeminiRetryConfig() {
  const maxAttempts = Number(process.env.GEMINI_RETRY_MAX_ATTEMPTS ?? 4);
  const baseDelayMs = Number(process.env.GEMINI_RETRY_BASE_DELAY_MS ?? 1500);
  return {
    maxAttempts:
      Number.isFinite(maxAttempts) && maxAttempts > 0 ? maxAttempts : 4,
    baseDelayMs:
      Number.isFinite(baseDelayMs) && baseDelayMs > 0 ? baseDelayMs : 1500,
  };
}

/**
 * Wrap a single Gemini `generateContent` call in an exponential-backoff
 * retry loop for transient failures. Returns the response text on success.
 *
 * Why a free function instead of a method? Pure helper, no `this` needed,
 * easier to unit-test in isolation, and reusable from `GeminiAnalysisService`
 * if we ever decide to harden the CV pipeline the same way.
 *
 * Backoff schedule with defaults (4 attempts, 1500ms base):
 *   attempt 1: immediate
 *   attempt 2: ~1.5s + jitter
 *   attempt 3: ~3.0s + jitter
 *   attempt 4: ~6.0s + jitter
 *   total worst-case wait: ~10s before surfacing the error
 *
 * Jitter is ±25% so two simultaneous evaluations don't retry in lockstep
 * and stampede the API again.
 */
async function callGeminiWithRetry(
  invoke: () => Promise<{ response: { text: () => string } }>,
  logger: Logger,
): Promise<string> {
  const { maxAttempts, baseDelayMs } = readGeminiRetryConfig();
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await invoke();
      const raw = response.response.text();
      if (attempt > 1) {
        logger.log(`Gemini call succeeded on attempt ${attempt}`);
      }
      return raw;
    } catch (error) {
      lastError = error;
      const status = extractGeminiStatus(error);
      const isTransient =
        status !== null && TRANSIENT_GEMINI_STATUSES.has(status);

      if (!isTransient || attempt === maxAttempts) {
        // Either non-retryable, or we've exhausted retries — bubble up.
        throw error;
      }

      // Exponential backoff with ±25% jitter.
      const base = baseDelayMs * Math.pow(2, attempt - 1);
      const jitter = base * (Math.random() * 0.5 - 0.25);
      const delay = Math.max(0, Math.round(base + jitter));
      logger.warn(
        `Gemini ${status} on attempt ${attempt}/${maxAttempts}; retrying in ${delay}ms`,
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  // Defensive — the loop above always either returns or throws.
  throw lastError instanceof Error
    ? lastError
    : new Error('Gemini retry exhausted with no error captured');
}

/**
 * Pull a numeric HTTP status out of a Gemini SDK error. The SDK exposes it
 * as a top-level `status` property on `GoogleGenerativeAIFetchError`, but
 * we keep the access defensive so a future SDK change can't crash us.
 */
function extractGeminiStatus(error: unknown): number | null {
  if (error && typeof error === 'object' && 'status' in error) {
    const s = (error as { status: unknown }).status;
    if (typeof s === 'number') return s;
  }
  // Fallback — sniff the message.
  if (error instanceof Error) {
    const m = /\[(\d{3})\s/.exec(error.message);
    if (m) return Number(m[1]);
  }
  return null;
}
