import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  CreditTxnReason,
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  Prisma,
  SequentialInterviewStatus,
  Specialization,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';
import { CreditsService } from '../credits/credits.service';
import { CREDIT_COSTS } from '../credits/credit-costs';
import { EmailService } from '../email/email.service';
import { JobsService } from '../jobs/jobs.service';
import { CreateSequentialInterviewDto } from './dto/create-sequential-interview.dto';
import {
  SequentialInterviewResponseDto,
  SequentialStageDto,
} from './dto/sequential-interview-response.dto';

/**
 * The stages of a sequential flow, in execution order. Keeping
 * this as a tuple (not just any string[]) lets us index into it for
 * "what's the next stage?" math without if/else.
 */
const STAGE_ORDER = [
  'hr',
  'technical',
  'ai_usage',
  'english',
  'coding',
] as const;
type SequentialStage = (typeof STAGE_ORDER)[number];

/** Map a stage slot to the InterviewCategory it runs. */
const CATEGORY_BY_STAGE: Record<SequentialStage, InterviewCategory> = {
  hr: InterviewCategory.HR,
  technical: InterviewCategory.TECHNICAL,
  ai_usage: InterviewCategory.AI_USAGE,
  english: InterviewCategory.ENGLISH_PROFICIENCY,
  coding: InterviewCategory.LIVE_CODING,
};

/** Inverse of CATEGORY_BY_STAGE — resolve a configured category to its slot. */
const STAGE_BY_CATEGORY: Partial<Record<InterviewCategory, SequentialStage>> = {
  [InterviewCategory.HR]: 'hr',
  [InterviewCategory.TECHNICAL]: 'technical',
  [InterviewCategory.AI_USAGE]: 'ai_usage',
  [InterviewCategory.ENGLISH_PROFICIENCY]: 'english',
  [InterviewCategory.LIVE_CODING]: 'coding',
};

/** The full self-serve pipeline: every supported stage, in canonical order. */
const ALL_STAGES: InterviewCategory[] = [
  InterviewCategory.HR,
  InterviewCategory.TECHNICAL,
  InterviewCategory.AI_USAGE,
  InterviewCategory.ENGLISH_PROFICIENCY,
  InterviewCategory.LIVE_CODING,
];

/**
 * Normalize an arbitrary set of categories to the canonical execution order
 * (HR → Technical → AI Usage → English → Coding), dropping anything
 * unsupported and de-duping.
 */
function orderStages(stages: InterviewCategory[]): SequentialStage[] {
  return STAGE_ORDER.filter((slot) =>
    stages.some((c) => STAGE_BY_CATEGORY[c] === slot),
  );
}

/** Shared, normalized inputs for building a sequential flow. */
interface FlowConfig {
  candidateId: string;
  stages: SequentialStage[];
  difficulty: InterviewDifficulty;
  targetJobDescription: string | null;
  customInstructions: string | null;
  languageOverride: string | null;
  codingLanguage: string | null;
  discipline: Discipline | null;
  specialization: Specialization | null;
  jobId: string | null;
  clerkOrgId: string | null;
  customJobPostId?: string | null;
  /**
   * Charge the candidate the sequential-start fee. True for self-serve
   * practice; false for recruiter magic-link flows (the company is screening
   * the candidate — they shouldn't pay to be interviewed).
   */
  chargeCredits?: boolean;
}

/**
 * Orchestrator for the "do HR → technical → coding in order" flow.
 *
 * Design choices worth knowing:
 *
 *   - **Each stage is a normal `Interview` row.** All the existing
 *     scoring, replay, evaluation, dashboard, results-page, etc.
 *     machinery works on each stage with zero special-casing. The
 *     parent `SequentialInterview` is just an orchestration tracker.
 *
 *   - **All three stage rows are created up front.** No partial state
 *     where the parent exists but a stage doesn't. Every stage starts
 *     PENDING; the candidate works through HR → technical → coding in
 *     order.
 *
 *   - **Shared context propagates to every stage.** JD + difficulty
 *     are set on the parent and copied to each child Interview, so
 *     the agent / plan generator / problem selector all see the same
 *     framing across the three stages.
 *
 *   - **Sequential status is derived, not commanded.** A flow moves
 *     to COMPLETED automatically once all three stages (HR, technical
 *     and coding) have been scored. `deriveStatus` is the one place
 *     that decision lives.
 */
@Injectable()
export class SequentialInterviewService {
  private readonly logger = new Logger(SequentialInterviewService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly codingSubmissions: CodingSubmissionService,
    private readonly email: EmailService,
    private readonly credits: CreditsService,
    private readonly jobs: JobsService,
  ) {}

  /**
   * Self-serve entry point. Creates a full HR → Technical → Coding flow
   * from the candidate-facing setup page. No job/org tagging.
   *
   * @throws never on validation — DTO guards already ran at the
   * controller boundary.
   */
  async create(
    candidateId: string,
    dto: CreateSequentialInterviewDto,
  ): Promise<SequentialInterviewResponseDto> {
    return this.createFlow({
      candidateId,
      stages: orderStages(ALL_STAGES),
      difficulty: dto.difficulty,
      targetJobDescription: dto.targetJobDescription?.trim() || null,
      customInstructions: dto.customInstructions?.trim() || null,
      languageOverride: dto.languageOverride?.trim() || null,
      codingLanguage: dto.codingLanguage ?? null,
      discipline: dto.discipline ?? null,
      specialization: dto.specialization ?? null,
      jobId: null,
      clerkOrgId: null,
      customJobPostId: null,
      chargeCredits: true,
    });
  }

  /**
   * Magic-link entry point. A candidate who opened a recruiter's posting
   * link starts the pipeline the recruiter configured: the JobPosting
   * supplies the stage subset, seniority, JD and track hints, and the
   * resulting flow is tagged with `jobId` + `clerkOrgId` so it rolls up
   * under the posting on the recruiter dashboard.
   *
   * @throws NotFoundException when the posting is missing.
   * @throws ForbiddenException when the posting is closed or has no stages.
   */
  async createFromJob(
    candidateId: string,
    jobId: string,
  ): Promise<SequentialInterviewResponseDto> {
    const { job, invitation } = await this.jobs.assertJobApplicationAllowed(
      jobId,
      candidateId,
    );

    const stages = orderStages(job.stages);
    if (stages.length === 0) {
      throw new ForbiddenException(
        'This job posting has no interview stages configured',
      );
    }

    const flow = await this.createFlow({
      candidateId,
      stages,
      difficulty: job.seniority,
      targetJobDescription: this.jobs.buildInterviewContext(job),
      customInstructions: null,
      languageOverride: job.language?.trim() || null,
      codingLanguage: job.codingLanguage ?? null,
      discipline: job.discipline ?? null,
      specialization: job.specialization ?? null,
      jobId: job.id,
      clerkOrgId: job.clerkOrgId,
      customJobPostId: null,
    });
    if (invitation) {
      await this.jobs.markInvitationAccepted(
        invitation.id,
        candidateId,
        flow.id,
      );
    }
    return flow;
  }

  /**
   * Candidate-owned external job-post entry point. The caller has already
   * resolved and authorized the saved post; this method creates a normal
   * sequential practice flow while retaining the customJobPostId for history.
   */
  async createFromCustomJobPost(
    candidateId: string,
    customJobPostId: string,
    dto: CreateSequentialInterviewDto,
  ): Promise<SequentialInterviewResponseDto> {
    return this.createFlow({
      candidateId,
      stages: orderStages(ALL_STAGES),
      difficulty: dto.difficulty,
      targetJobDescription: dto.targetJobDescription?.trim() || null,
      customInstructions: dto.customInstructions?.trim() || null,
      languageOverride: dto.languageOverride?.trim() || null,
      codingLanguage: dto.codingLanguage ?? null,
      discipline: dto.discipline ?? null,
      specialization: dto.specialization ?? null,
      jobId: null,
      clerkOrgId: null,
      customJobPostId,
      chargeCredits: true,
    });
  }

  /**
   * Shared builder: creates the parent + only the configured child stage
   * rows in a single transaction. The `*InterviewId` column for any stage
   * NOT in `config.stages` stays null; everything else (tags, shared
   * context) propagates uniformly to whichever stages are present.
   */
  private async createFlow(
    config: FlowConfig,
  ): Promise<SequentialInterviewResponseDto> {
    const {
      candidateId,
      stages,
      difficulty,
      targetJobDescription,
      customInstructions,
      languageOverride,
      codingLanguage,
      discipline,
      specialization,
      jobId,
      clerkOrgId,
      customJobPostId,
    } = config;

    const result = await this.prisma.$transaction(async (tx) => {
      // Create only the configured stage rows, learning their ids, then
      // create the parent referencing whichever stages exist. The coding
      // stage has no voice, so `languageOverride` is only set on the
      // voice stages (HR + Technical).
      const ids: Partial<Record<SequentialStage, string>> = {};

      for (const slot of stages) {
        const isVoice =
          slot === 'hr' || slot === 'technical' || slot === 'english';
        const row = await tx.interview.create({
          data: {
            candidateId,
            status: InterviewStatus.PENDING,
            category: CATEGORY_BY_STAGE[slot],
            difficulty,
            targetJobDescription,
            customInstructions,
            jobId,
            clerkOrgId,
            sequentialStage: slot,
            // Track hints only apply to the technical stage.
            discipline: slot === 'technical' ? discipline : null,
            specialization: slot === 'technical' ? specialization : null,
            languageOverride: isVoice ? languageOverride : null,
          },
        });
        ids[slot] = row.id;
      }

      const parent = await tx.sequentialInterview.create({
        data: {
          candidateId,
          status: SequentialInterviewStatus.IN_PROGRESS,
          stages: stages.map((slot) => CATEGORY_BY_STAGE[slot]),
          hrInterviewId: ids.hr ?? null,
          technicalInterviewId: ids.technical ?? null,
          aiUsageInterviewId: ids.ai_usage ?? null,
          englishInterviewId: ids.english ?? null,
          codingInterviewId: ids.coding ?? null,
          targetJobDescription,
          customInstructions,
          difficulty,
          codingLanguage,
          jobId,
          clerkOrgId,
          customJobPostId: customJobPostId ?? null,
        },
      });

      const createdIds = Object.values(ids);
      await tx.interview.updateMany({
        where: { id: { in: createdIds } },
        data: { sequentialInterviewId: parent.id },
      });

      // Charge the candidate for self-serve pipelines, atomically with the
      // create — insufficient credits (402) rolls the whole flow back. Skipped
      // for recruiter magic-link flows.
      if (config.chargeCredits) {
        await this.credits.spend(
          candidateId,
          CREDIT_COSTS.SEQUENTIAL_START,
          {
            reason: CreditTxnReason.ACTION_SPEND,
            referenceType: 'sequential-interview',
            referenceId: parent.id,
          },
          tx,
        );
      }

      return { parent, ids };
    });

    this.logger.log(
      `Sequential interview ${result.parent.id} created for ${candidateId} ` +
        `(stages=${stages.join(',')}${jobId ? ` job=${jobId}` : ''})`,
    );

    return this.findOne(result.parent.id, candidateId);
  }

  /**
   * Lightweight list endpoint for the candidate's sequential flows.
   * Returns a flat shape (no per-stage objects) so the comparison-
   * page dropdowns can render dozens of entries without exploding
   * payload size. Use `findOne` when you need full stage detail.
   *
   * Ordered newest-first so the most recent flows surface at the top
   * of the dropdown — typical comparison is "newest vs second-newest"
   * to see progress over time.
   */
  async listByCandidate(candidateId: string): Promise<
    Array<{
      id: string;
      status: SequentialInterviewStatus;
      difficulty: InterviewDifficulty;
      createdAt: Date;
      completedAt: Date | null;
    }>
  > {
    const rows = await this.prisma.sequentialInterview.findMany({
      where: { candidateId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        difficulty: true,
        createdAt: true,
        completedAt: true,
      },
    });
    return rows;
  }

  /**
   * Fetch a single sequential flow with each stage's current status +
   * score. Always recomputes the parent's status before returning so
   * the UI never sees stale IN_PROGRESS when both scored stages are
   * actually done.
   */
  async findOne(
    id: string,
    candidateId: string,
  ): Promise<SequentialInterviewResponseDto> {
    const parent = await this.prisma.sequentialInterview.findUnique({
      where: { id },
    });
    if (!parent) {
      throw new NotFoundException(`Sequential interview ${id} not found`);
    }
    if (parent.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You can only view your own sequential interviews',
      );
    }

    // Source of truth for which stages this flow runs: a stage exists iff
    // its `*InterviewId` column is non-null. Robust for both full self-serve
    // flows and recruiter subsets, and backward-compatible with legacy rows.
    const slotId: Record<SequentialStage, string | null> = {
      hr: parent.hrInterviewId,
      technical: parent.technicalInterviewId,
      ai_usage: parent.aiUsageInterviewId,
      english: parent.englishInterviewId,
      coding: parent.codingInterviewId,
    };
    const activeSlots = STAGE_ORDER.filter((slot) => slotId[slot] != null);
    const activeIds = activeSlots.map((slot) => slotId[slot] as string);

    // One query for whichever stages exist — saves per-stage round-trips.
    const stages = await this.prisma.interview.findMany({
      where: { id: { in: activeIds } },
      include: { evaluation: true },
    });

    const byStage = new Map<SequentialStage, (typeof stages)[number]>();
    for (const s of stages) {
      if (
        s.sequentialStage &&
        STAGE_ORDER.includes(s.sequentialStage as SequentialStage)
      ) {
        byStage.set(s.sequentialStage as SequentialStage, s);
      }
    }

    // Compute the coding stage's score from CodingSubmission (it never
    // produces an InterviewEvaluation row). Same path as the dashboard
    // list — keeps "what's my coding score" consistent everywhere.
    const codingInterview = byStage.get('coding');
    const codingScore = codingInterview
      ? await this.codingSubmissions.getInterviewCodingScore(codingInterview.id)
      : null;

    // HR + technical are both voice interviews — their score is the
    // overallScore of their InterviewEvaluation row.
    const hrStage = this.shapeStage(
      byStage.get('hr'),
      'hr',
      byStage.get('hr')?.evaluation?.overallScore ?? null,
    );
    const technicalStage = this.shapeStage(
      byStage.get('technical'),
      'technical',
      byStage.get('technical')?.evaluation?.overallScore ?? null,
    );
    const codingStage = this.shapeStage(
      byStage.get('coding'),
      'coding',
      codingScore,
    );
    const aiUsageStage = this.shapeStage(
      byStage.get('ai_usage'),
      'ai_usage',
      byStage.get('ai_usage')?.evaluation?.overallScore ?? null,
    );
    const englishStage = this.shapeStage(
      byStage.get('english'),
      'english',
      byStage.get('english')?.evaluation?.overallScore ?? null,
    );

    const scoreBySlot: Record<SequentialStage, number | null> = {
      hr: hrStage.score,
      technical: technicalStage.score,
      ai_usage: aiUsageStage.score,
      english: englishStage.score,
      coding: codingStage.score,
    };

    // Derive parent status from the active stages only. Single source of
    // truth so we don't drift between "rows in DB" and "what the UI shows."
    const derivedStatus = this.deriveStatus({
      scoreBySlot,
      activeSlots,
      current: parent.status,
    });
    let responseCompletedAt = parent.completedAt;
    if (derivedStatus !== parent.status) {
      const completedAt =
        derivedStatus === SequentialInterviewStatus.COMPLETED
          ? new Date()
          : parent.completedAt;
      await this.prisma.sequentialInterview.update({
        where: { id: parent.id },
        data: {
          status: derivedStatus,
          completedAt,
        },
      });
      responseCompletedAt = completedAt;
      if (derivedStatus === SequentialInterviewStatus.COMPLETED) {
        void this.notifyRecruiterOfCompletion(parent.id);
        void this.notifyCandidateOfCompletion(parent.id);
      }
    }

    // Combined score = arithmetic mean of every active stage that has a score.
    const scoredValues = activeSlots
      .map((slot) => scoreBySlot[slot])
      .filter((s): s is number => s !== null);
    const combinedScore =
      scoredValues.length > 0
        ? Math.round(
            scoredValues.reduce((sum, x) => sum + x, 0) / scoredValues.length,
          )
        : null;

    // Next-stage hint: first active stage (in flow order) still unscored.
    const nextStage =
      activeSlots.find((slot) => scoreBySlot[slot] === null) ?? null;

    return {
      id: parent.id,
      candidateId: parent.candidateId,
      status: derivedStatus,
      targetJobDescription: parent.targetJobDescription,
      customInstructions: parent.customInstructions,
      difficulty: parent.difficulty,
      codingLanguage: parent.codingLanguage,
      createdAt: parent.createdAt,
      completedAt: responseCompletedAt,
      combinedScore,
      jobId: parent.jobId,
      configuredStages: activeSlots.map((slot) => CATEGORY_BY_STAGE[slot]),
      stages: {
        hr: hrStage,
        technical: technicalStage,
        ai_usage: aiUsageStage,
        english: englishStage,
        coding: codingStage,
      },
      nextStage,
    };
  }

  /** Shape a single stage row into the response DTO format. */
  private shapeStage(
    interview:
      | Prisma.InterviewGetPayload<{ include: { evaluation: true } }>
      | undefined,
    stage: SequentialStage,
    score: number | null,
  ): SequentialStageDto {
    if (!interview) {
      // Defensive — should never hit because configured stages are created in
      // the transaction. Surface a clear shape so the UI doesn't crash.
      return {
        stage,
        interviewId: '',
        category: this.categoryForStage(stage),
        status: InterviewStatus.PENDING,
        score: null,
      };
    }
    return {
      stage,
      interviewId: interview.id,
      category: interview.category,
      status: score !== null ? InterviewStatus.COMPLETED : interview.status,
      score,
    };
  }

  private categoryForStage(stage: SequentialStage): InterviewCategory {
    return CATEGORY_BY_STAGE[stage];
  }

  /**
   * Pure derivation: a flow is COMPLETED iff EVERY active stage has produced
   * a score. Only the stages this flow actually runs count — a recruiter
   * subset of { HR, Technical } completes once those two score, with no
   * coding stage to wait on. Keeps the truth-state in one place so race
   * conditions can't slip in.
   */
  private deriveStatus(input: {
    scoreBySlot: Record<SequentialStage, number | null>;
    activeSlots: SequentialStage[];
    current: SequentialInterviewStatus;
  }): SequentialInterviewStatus {
    // Never resurrect an ABANDONED flow — the candidate explicitly
    // ended it.
    if (input.current === SequentialInterviewStatus.ABANDONED) {
      return SequentialInterviewStatus.ABANDONED;
    }
    const allScored =
      input.activeSlots.length > 0 &&
      input.activeSlots.every((slot) => input.scoreBySlot[slot] !== null);
    return allScored
      ? SequentialInterviewStatus.COMPLETED
      : SequentialInterviewStatus.IN_PROGRESS;
  }

  private async notifyRecruiterOfCompletion(
    sequentialInterviewId: string,
  ): Promise<void> {
    try {
      const flow = await this.prisma.sequentialInterview.findUnique({
        where: { id: sequentialInterviewId },
        include: {
          candidate: { select: { email: true, targetRole: true } },
          job: {
            select: {
              title: true,
              recruiter: { select: { email: true } },
            },
          },
        },
      });
      if (!flow?.job) return;

      await this.email.send({
        to: flow.job.recruiter.email,
        subject: `Candidate completed interview: ${flow.job.title}`,
        text: [
          `A candidate completed the interview pipeline for "${flow.job.title}".`,
          '',
          `Candidate: ${flow.candidate.email}`,
          `Target role: ${flow.candidate.targetRole ?? 'Not provided'}`,
          `Pipeline id: ${flow.id}`,
          '',
          'Open the recruiter panel to review the scorecard and update the pipeline status.',
        ].join('\n'),
      });
    } catch (error) {
      this.logger.warn(
        `Completion email failed for sequential interview ${sequentialInterviewId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async notifyCandidateOfCompletion(
    sequentialInterviewId: string,
  ): Promise<void> {
    try {
      const flow = await this.prisma.sequentialInterview.findUnique({
        where: { id: sequentialInterviewId },
        include: {
          candidate: { select: { email: true, targetRole: true } },
          job: { select: { title: true } },
        },
      });
      if (!flow?.candidate.email) return;

      const appUrl =
        process.env.FRONTEND_URL ??
        process.env.APP_URL ??
        'http://localhost:3001';
      const subject = flow.job
        ? `Interview completed: ${flow.job.title}`
        : 'Your interview results are ready';
      const text = flow.job
        ? [
            `Thanks for completing the interview pipeline for "${flow.job.title}".`,
            '',
            'The hiring team has received your completed interview evidence and will review it from their workspace.',
            '',
            'Karworks',
          ].join('\n')
        : [
            'Your interview results are ready.',
            '',
            `Open your completed pipeline: ${appUrl}/interview/sequential/${flow.id}`,
            '',
            'Karworks',
          ].join('\n');

      await this.email.send({
        to: flow.candidate.email,
        subject,
        text,
      });
    } catch (error) {
      this.logger.warn(
        `Candidate completion email failed for sequential interview ${sequentialInterviewId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
