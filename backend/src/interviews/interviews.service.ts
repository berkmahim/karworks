import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  Interview,
  InterviewCategory,
  InterviewEvaluation,
  InterviewStatus,
  Prisma,
} from '@prisma/client';
import {
  GoogleGenerativeAI,
  SchemaType,
  type GenerativeModel,
  type Schema,
} from '@google/generative-ai';
import { PrismaService } from '../prisma/prisma.service';
import {
  ElevenlabsService,
  ConversationSummary,
} from '../elevenlabs/elevenlabs.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { InterviewResponseDto } from './dto/interview-response.dto';
import { EvaluationResponseDto } from './dto/evaluation-response.dto';
import { InterviewListItemDto } from './dto/interview-list-item.dto';
import { PublicInterviewDto } from './dto/public-interview.dto';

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
  return disciplineLabel
    ? `${specLabel} (${disciplineLabel})`
    : specLabel;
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
 * Shape of the JSON the Gemini evaluator returns. Enforced via Structured
 * Outputs (`responseSchema`) so the parsed JSON is safe to persist directly.
 */
interface EvaluatorResult {
  cvScore: number;
  interviewScore: number;
  overallScore: number;
  pros: string[];
  cons: string[];
  cvDiscrepancies: string[];
  hiddenStrengths: string[];
  detailedFeedback: string;
  questionFeedback: QuestionFeedback[];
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
    'questionFeedback',
  ],
};

/**
 * InterviewsService handles all business logic for interview session lifecycle,
 * including the Deep Evaluation pipeline that fuses the candidate's CV, profile
 * and conversation transcript into a structured scorecard.
 */
@Injectable()
export class InterviewsService {
  private readonly logger = new Logger(InterviewsService.name);
  private readonly evaluatorModel: GenerativeModel | null;
  private readonly evaluatorModelName =
    process.env.GEMINI_MODEL ?? 'gemini-flash-latest';

  constructor(
    private readonly prisma: PrismaService,
    private readonly elevenlabs: ElevenlabsService,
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
      // Discipline/specialization are only meaningful for TECHNICAL; the
      // LIVE_CODING and HR flows always store null even if the client
      // accidentally sent values (DTO ValidateIf already drops them, this is
      // belt-and-braces).
      const isTechnical = dto.category === InterviewCategory.TECHNICAL;

      const interview: Interview = await this.prisma.interview.create({
        data: {
          candidateId,
          jobId: dto.jobId ?? null,
          status: InterviewStatus.PENDING,
          category: dto.category,
          discipline: isTechnical ? dto.discipline ?? null : null,
          specialization: isTechnical ? dto.specialization ?? null : null,
          difficulty: dto.difficulty,
          targetRoleOverride: dto.targetRoleOverride ?? null,
          seniorityOverride: dto.seniorityOverride ?? null,
          techStackOverride: dto.techStackOverride ?? [],
          languageOverride: dto.languageOverride ?? null,
        },
      });

      this.logger.log(
        `Interview created (id=${interview.id}, candidateId=${candidateId}, category=${interview.category}, discipline=${interview.discipline}, specialization=${interview.specialization}, difficulty=${interview.difficulty})`,
      );

      return this.toResponseDto(interview);
    } catch (error) {
      this.logger.error(
        `Failed to create interview for candidate ${candidateId}`,
        error,
      );
      throw error;
    }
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

    return interviews.map((i) => ({
      id: i.id,
      status: i.status,
      createdAt: i.createdAt,
      hasEvaluation: i.evaluation !== null,
      overallScore: i.evaluation?.overallScore ?? null,
      cvScore: i.evaluation?.cvScore ?? null,
      interviewScore: i.evaluation?.interviewScore ?? null,
      category: i.category,
      discipline: i.discipline,
      specialization: i.specialization,
      difficulty: i.difficulty,
    }));
  }

  /**
   * Runs the Deep Evaluation pipeline for a finished interview.
   *
   * Flow:
   *   1. Verify the interview exists and belongs to the caller
   *   2. Return the existing evaluation if one is already persisted (idempotent)
   *   3. Fetch the ElevenLabs conversation transcript
   *   4. Load the candidate's profile + cvText
   *   5. Call OpenAI with a strict JSON-schema structured output
   *   6. Persist + return the InterviewEvaluation
   *
   * @param interviewId   UUID of the interview session
   * @param conversationId  ElevenLabs conversation ID from the client
   * @param candidateId   Clerk userId of the authenticated caller
   */
  async evaluate(
    interviewId: string,
    conversationId: string,
    candidateId: string,
  ): Promise<EvaluationResponseDto> {
    // ── 1. Load + authorise ────────────────────────────────────────────────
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

    // ── 2. Idempotency ─────────────────────────────────────────────────────
    if (interview.evaluation) {
      this.logger.log(`Evaluation already exists for interview ${interviewId}`);
      return this.toEvaluationDto(interview.evaluation);
    }

    // ── 3. Fetch transcript ────────────────────────────────────────────────
    // Poll until ElevenLabs has finalised the transcript; calling immediately
    // after the session ends used to return an empty transcript and
    // poison the evaluator (interviewScore = 0). See
    // `waitForFinalTranscript` for the polling contract.
    const conversation =
      await this.elevenlabs.waitForFinalTranscript(conversationId);

    // ── 4. Load candidate profile + CV ─────────────────────────────────────
    const candidate = await this.prisma.user.findUnique({
      where: { id: candidateId },
      include: EVALUATOR_PROFILE_INCLUDE,
    });
    if (!candidate) {
      throw new NotFoundException(`Candidate ${candidateId} not found`);
    }

    // ── 5. Call OpenAI ─────────────────────────────────────────────────────
    const result = await this.runEvaluator(candidate, conversation, {
      category: interview.category,
      discipline: interview.discipline,
      specialization: interview.specialization,
      difficulty: interview.difficulty,
    });

    // ── 6. Persist ─────────────────────────────────────────────────────────
    try {
      const saved = await this.prisma.interviewEvaluation.create({
        data: {
          interviewId,
          cvScore: result.cvScore,
          interviewScore: result.interviewScore,
          overallScore: result.overallScore,
          pros: result.pros,
          cons: result.cons,
          cvDiscrepancies: result.cvDiscrepancies,
          hiddenStrengths: result.hiddenStrengths,
          detailedFeedback: result.detailedFeedback,
          // Cast through unknown because Prisma's `Json` input type is the
          // generic `Prisma.InputJsonValue`; our `QuestionFeedback[]`
          // satisfies it structurally but the compiler can't see that.
          questionFeedback:
            result.questionFeedback as unknown as Prisma.InputJsonValue,
        },
      });

      // Mark the interview as completed once we have a scorecard
      await this.prisma.interview.update({
        where: { id: interviewId },
        data: { status: InterviewStatus.COMPLETED },
      });

      this.logger.log(
        `Evaluation saved for interview ${interviewId} (overall=${saved.overallScore})`,
      );
      return this.toEvaluationDto(saved);
    } catch (error) {
      // A race could still produce P2002 (another request saved it first) —
      // fall back to the existing record so the client always sees one.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.interviewEvaluation.findUnique({
          where: { interviewId },
        });
        if (existing) return this.toEvaluationDto(existing);
      }
      this.logger.error(
        `Failed to persist evaluation for interview ${interviewId}`,
        error,
      );
      throw error;
    }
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
    },
  ): Promise<EvaluatorResult> {
    if (!this.evaluatorModel) {
      throw new InternalServerErrorException(
        'GOOGLE_GEMINI_API_KEY is not configured',
      );
    }

    const transcriptText = (conversation.transcript ?? [])
      .filter((m) => m.message && m.message.trim().length > 0)
      .map(
        (m) =>
          `${m.role === 'agent' ? 'INTERVIEWER' : 'CANDIDATE'}: ${m.message}`,
      )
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
      ? `\nThe candidate sat a ${formatTaxonomyForPrompt(sessionContext.category, sessionContext.discipline, sessionContext.specialization)} interview at the ${sessionContext.difficulty?.toLowerCase() ?? 'unspecified'} level — calibrate every score and piece of feedback against that bar (e.g. an ADVANCED candidate should be expected to reason about trade-offs, not just recall facts).`
      : '';

    const prompt = `You are a senior engineering hiring manager conducting a deep post-interview evaluation.${sessionFraming}
Your job is to synthesize three independent signals into a single scorecard:
  1. The candidate's declared PROFILE (self-reported: target role, tech stack, experience)
  2. The candidate's parsed CV TEXT (what they put on paper)
  3. The INTERVIEW TRANSCRIPT (what they actually demonstrated)

Critically, cross-reference the CV against the transcript. Call out:
  - DISCREPANCIES: claims on the CV the candidate could not back up in the interview.
  - HIDDEN STRENGTHS: positive qualities visible in the interview that the CV undersells.

Scoring guidance (0-100):
  - cvScore: strength of the CV alone (relevance, clarity, depth)
  - interviewScore: the candidate's in-interview performance (communication, technical depth, problem-solving)
  - overallScore: weighted blend; penalise hard for major CV discrepancies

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
      knowledge gap.

All feedback (top-level and per-question) must be written directly to the
candidate in the second person ("you said…", "you could have…"), be
concrete, and cite specific moments. Never write "the candidate" — write
"you".

Return only the JSON object defined by the response schema.

== CANDIDATE PROFILE (declared) ==
${profileSummary}

== CV TEXT (parsed from uploaded resume) ==
${candidate.cvText ?? '(No CV on file — base cvScore on the declared profile only.)'}

== INTERVIEW TRANSCRIPT ==
${transcriptText || '(Transcript was empty — note this in feedback and score interviewScore low.)'}`;

    try {
      const response = await this.evaluatorModel.generateContent(prompt);
      const raw = response.response.text();
      if (!raw) {
        throw new InternalServerErrorException(
          'Gemini returned an empty response',
        );
      }
      return JSON.parse(raw) as EvaluatorResult;
    } catch (error) {
      if (error instanceof InternalServerErrorException) throw error;
      this.logger.error('Gemini evaluation call failed', error);
      throw new InternalServerErrorException('Evaluation engine failure');
    }
  }

  /** Maps a Prisma Interview model to the outbound InterviewResponseDto. */
  private toResponseDto(interview: Interview): InterviewResponseDto {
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
    dto.questionFeedback = (evalRow.questionFeedback ??
      null) as QuestionFeedback[] | null;
    dto.createdAt = evalRow.createdAt;
    return dto;
  }
}
