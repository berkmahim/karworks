import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  Interview,
  InterviewEvaluation,
  InterviewStatus,
  Prisma,
} from '@prisma/client';
import OpenAI from 'openai';
import { PrismaService } from '../prisma/prisma.service';
import {
  ElevenlabsService,
  ConversationSummary,
} from '../elevenlabs/elevenlabs.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { InterviewResponseDto } from './dto/interview-response.dto';
import { EvaluationResponseDto } from './dto/evaluation-response.dto';
import { InterviewListItemDto } from './dto/interview-list-item.dto';

// ── Prisma include spec for profile + CV fields used by the evaluator ─────────
const EVALUATOR_PROFILE_INCLUDE = {
  education: true,
  experiences: true,
  projects: true,
} as const;

/**
 * Shape of the JSON the OpenAI evaluator returns. Enforced via Structured
 * Outputs (`response_format: { type: 'json_schema', strict: true }`).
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
}

const EVALUATION_JSON_SCHEMA = {
  name: 'DeepEvaluation',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      cvScore: { type: 'integer', minimum: 0, maximum: 100 },
      interviewScore: { type: 'integer', minimum: 0, maximum: 100 },
      overallScore: { type: 'integer', minimum: 0, maximum: 100 },
      pros: { type: 'array', items: { type: 'string' } },
      cons: { type: 'array', items: { type: 'string' } },
      cvDiscrepancies: { type: 'array', items: { type: 'string' } },
      hiddenStrengths: { type: 'array', items: { type: 'string' } },
      detailedFeedback: { type: 'string' },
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
    ],
  },
} as const;

/**
 * InterviewsService handles all business logic for interview session lifecycle,
 * including the Deep Evaluation pipeline that fuses the candidate's CV, profile
 * and conversation transcript into a structured scorecard.
 */
@Injectable()
export class InterviewsService {
  private readonly logger = new Logger(InterviewsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly elevenlabs: ElevenlabsService,
  ) {}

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
      const interview: Interview = await this.prisma.interview.create({
        data: {
          candidateId,
          jobId: dto.jobId ?? null,
          status: InterviewStatus.PENDING,
        },
      });

      this.logger.log(
        `Interview created (id=${interview.id}, candidateId=${candidateId})`,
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
    const conversation = await this.elevenlabs.getConversationTranscript(
      conversationId,
    );

    // ── 4. Load candidate profile + CV ─────────────────────────────────────
    const candidate = await this.prisma.user.findUnique({
      where: { id: candidateId },
      include: EVALUATOR_PROFILE_INCLUDE,
    });
    if (!candidate) {
      throw new NotFoundException(`Candidate ${candidateId} not found`);
    }

    // ── 5. Call OpenAI ─────────────────────────────────────────────────────
    const result = await this.runEvaluator(candidate, conversation);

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
      this.logger.error(`Failed to persist evaluation for interview ${interviewId}`, error);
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

  // ── Private helpers ────────────────────────────────────────────────────────

  /**
   * Calls OpenAI with the candidate context + transcript and returns a parsed
   * evaluator result. Uses JSON-schema structured outputs for deterministic
   * shape — no ad-hoc parsing.
   */
  private async runEvaluator(
    candidate: Prisma.UserGetPayload<{ include: typeof EVALUATOR_PROFILE_INCLUDE }>,
    conversation: ConversationSummary,
  ): Promise<EvaluatorResult> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new InternalServerErrorException('OPENAI_API_KEY is not configured');
    }

    const openai = new OpenAI({ apiKey });

    const transcriptText = (conversation.transcript ?? [])
      .filter((m) => m.message && m.message.trim().length > 0)
      .map((m) => `${m.role === 'agent' ? 'INTERVIEWER' : 'CANDIDATE'}: ${m.message}`)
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

    const systemPrompt = `You are a senior engineering hiring manager conducting a deep post-interview evaluation.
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

Feedback must be concrete, cite specific moments, and be written directly to the candidate (second person).
Return only the JSON object defined by the schema.`;

    const userPrompt = `== CANDIDATE PROFILE (declared) ==
${profileSummary}

== CV TEXT (parsed from uploaded resume) ==
${candidate.cvText ?? '(No CV on file — base cvScore on the declared profile only.)'}

== INTERVIEW TRANSCRIPT ==
${transcriptText || '(Transcript was empty — note this in feedback and score interviewScore low.)'}`;

    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        temperature: 0.3,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: EVALUATION_JSON_SCHEMA,
        },
      });

      const raw = completion.choices[0]?.message?.content;
      if (!raw) {
        throw new InternalServerErrorException('OpenAI returned an empty response');
      }
      return JSON.parse(raw) as EvaluatorResult;
    } catch (error) {
      if (error instanceof InternalServerErrorException) throw error;
      this.logger.error('OpenAI evaluation call failed', error);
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
    dto.createdAt = evalRow.createdAt;
    return dto;
  }
}
