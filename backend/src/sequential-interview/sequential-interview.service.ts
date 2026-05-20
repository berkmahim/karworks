import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  Prisma,
  SequentialInterviewStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';
import { CreateSequentialInterviewDto } from './dto/create-sequential-interview.dto';
import {
  SequentialInterviewResponseDto,
  SequentialStageDto,
} from './dto/sequential-interview-response.dto';

/**
 * The three stages of a sequential flow, in execution order. Keeping
 * this as a tuple (not just any string[]) lets us index into it for
 * "what's the next stage?" math without if/else.
 */
const STAGE_ORDER = ['hr', 'technical', 'coding'] as const;
type SequentialStage = (typeof STAGE_ORDER)[number];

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
  ) {}

  /**
   * Create a new sequential flow + its three child Interview rows in a
   * single transaction. All three stages start PENDING — the candidate
   * works through HR → technical → coding in order.
   *
   * @throws never on validation — DTO guards already ran at the
   * controller boundary.
   */
  async create(
    candidateId: string,
    dto: CreateSequentialInterviewDto,
  ): Promise<SequentialInterviewResponseDto> {
    const trimmedJd = dto.targetJobDescription?.trim() || null;

    const result = await this.prisma.$transaction(async (tx) => {
      // Order matters: we create the three child rows first to learn
      // their ids, then create the parent referencing them. This keeps
      // the schema's NOT NULL constraints on the parent's stage-id
      // columns honest — there's never a window where the parent
      // exists with a NULL stage id.
      // Spoken language for the voice stages. The coding stage has no
      // voice, so `languageOverride` is intentionally not set on the
      // LIVE_CODING child — its programming language lives on the
      // parent (`codingLanguage`) instead.
      const spokenLanguageOverride = dto.languageOverride?.trim() || null;

      const hr = await tx.interview.create({
        data: {
          candidateId,
          // HR is the first real stage — a behavioural voice interview
          // scored through the same InterviewEvaluation pipeline as the
          // technical stage.
          status: InterviewStatus.PENDING,
          category: InterviewCategory.HR,
          difficulty: dto.difficulty,
          targetJobDescription: trimmedJd,
          languageOverride: spokenLanguageOverride,
          sequentialStage: 'hr',
        },
      });

      const technical = await tx.interview.create({
        data: {
          candidateId,
          status: InterviewStatus.PENDING,
          category: InterviewCategory.TECHNICAL,
          discipline: dto.discipline ?? null,
          specialization: dto.specialization ?? null,
          difficulty: dto.difficulty,
          targetJobDescription: trimmedJd,
          languageOverride: spokenLanguageOverride,
          sequentialStage: 'technical',
        },
      });

      const coding = await tx.interview.create({
        data: {
          candidateId,
          status: InterviewStatus.PENDING,
          category: InterviewCategory.LIVE_CODING,
          difficulty: dto.difficulty,
          targetJobDescription: trimmedJd,
          sequentialStage: 'coding',
        },
      });

      const parent = await tx.sequentialInterview.create({
        data: {
          candidateId,
          status: SequentialInterviewStatus.IN_PROGRESS,
          hrInterviewId: hr.id,
          technicalInterviewId: technical.id,
          codingInterviewId: coding.id,
          targetJobDescription: trimmedJd,
          difficulty: dto.difficulty,
          codingLanguage: dto.codingLanguage ?? null,
        },
      });

      // Back-fill the parent id on each child. We could have done this
      // during creation but Prisma doesn't have a sane way to "create
      // and reference back" in a single statement; two separate
      // updates keep the model declarative.
      await tx.interview.updateMany({
        where: { id: { in: [hr.id, technical.id, coding.id] } },
        data: { sequentialInterviewId: parent.id },
      });

      return { parent, hrId: hr.id, technicalId: technical.id, codingId: coding.id };
    });

    this.logger.log(
      `Sequential interview ${result.parent.id} created for ${candidateId} ` +
        `(hr=${result.hrId} technical=${result.technicalId} coding=${result.codingId})`,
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
  async listByCandidate(
    candidateId: string,
  ): Promise<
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

    // One query, all three stages — saves three round-trips.
    const stages = await this.prisma.interview.findMany({
      where: {
        id: {
          in: [
            parent.hrInterviewId,
            parent.technicalInterviewId,
            parent.codingInterviewId,
          ],
        },
      },
      include: { evaluation: true },
    });

    const byStage = new Map<SequentialStage, (typeof stages)[number]>();
    for (const s of stages) {
      if (s.sequentialStage && STAGE_ORDER.includes(s.sequentialStage as SequentialStage)) {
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
    const codingStage = this.shapeStage(byStage.get('coding'), 'coding', codingScore);

    // Derive parent status from the stages. Single source of truth so
    // we don't drift between "rows in DB" and "what the UI shows."
    const derivedStatus = this.deriveStatus({
      hrScore: hrStage.score,
      technicalScore: technicalStage.score,
      codingScore: codingStage.score,
      current: parent.status,
    });
    if (derivedStatus !== parent.status) {
      await this.prisma.sequentialInterview.update({
        where: { id: parent.id },
        data: {
          status: derivedStatus,
          completedAt:
            derivedStatus === SequentialInterviewStatus.COMPLETED
              ? new Date()
              : parent.completedAt,
        },
      });
      parent.status = derivedStatus;
    }

    // Combined score = arithmetic mean of every stage that has a score.
    // All three stages (HR, technical, coding) feed the average.
    const scoredValues = [
      hrStage.score,
      technicalStage.score,
      codingStage.score,
    ].filter((s): s is number => s !== null);
    const combinedScore =
      scoredValues.length > 0
        ? Math.round(
            scoredValues.reduce((sum, x) => sum + x, 0) / scoredValues.length,
          )
        : null;

    return {
      id: parent.id,
      candidateId: parent.candidateId,
      status: parent.status,
      targetJobDescription: parent.targetJobDescription,
      difficulty: parent.difficulty,
      codingLanguage: parent.codingLanguage,
      createdAt: parent.createdAt,
      completedAt: parent.completedAt,
      combinedScore,
      stages: {
        hr: hrStage,
        technical: technicalStage,
        coding: codingStage,
      },
      // Next-stage hint the UI uses to choose which button to highlight.
      // Returns the first stage (in HR → technical → coding order) that
      // still has a null score.
      nextStage:
        hrStage.score === null
          ? 'hr'
          : technicalStage.score === null
            ? 'technical'
            : codingStage.score === null
              ? 'coding'
              : null,
    };
  }

  /** Shape a single stage row into the response DTO format. */
  private shapeStage(
    interview:
      | (Prisma.InterviewGetPayload<{ include: { evaluation: true } }> | undefined)
      | undefined,
    stage: SequentialStage,
    score: number | null,
  ): SequentialStageDto {
    if (!interview) {
      // Defensive — should never hit because we created all three
      // stages in the transaction. Surface a clear shape so the UI
      // doesn't crash on undefined.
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
      status: interview.status,
      score,
    };
  }

  private categoryForStage(stage: SequentialStage): InterviewCategory {
    if (stage === 'hr') return InterviewCategory.HR;
    if (stage === 'technical') return InterviewCategory.TECHNICAL;
    return InterviewCategory.LIVE_CODING;
  }

  /**
   * Pure derivation: a flow is COMPLETED iff all three stages (HR,
   * technical and coding) have produced a score. Keeps the truth-state
   * in one place so race conditions can't slip in.
   */
  private deriveStatus(input: {
    hrScore: number | null;
    technicalScore: number | null;
    codingScore: number | null;
    current: SequentialInterviewStatus;
  }): SequentialInterviewStatus {
    // Never resurrect an ABANDONED flow — the candidate explicitly
    // ended it.
    if (input.current === SequentialInterviewStatus.ABANDONED) {
      return SequentialInterviewStatus.ABANDONED;
    }
    if (
      input.hrScore !== null &&
      input.technicalScore !== null &&
      input.codingScore !== null
    ) {
      return SequentialInterviewStatus.COMPLETED;
    }
    return SequentialInterviewStatus.IN_PROGRESS;
  }
}
