import { Injectable, Logger } from '@nestjs/common';
import {
  GoogleGenerativeAI,
  SchemaType,
  type GenerativeModel,
  type Schema,
} from '@google/generative-ai';
import { CreditTxnReason, Prisma } from '@prisma/client';
import { CreditsService } from '../credits/credits.service';
import { CREDIT_COSTS } from '../credits/credit-costs';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  fenceUntrusted,
  UNTRUSTED_INPUT_DIRECTIVE,
} from '../common/llm/untrusted-input';
import { JobsService } from './jobs.service';
import {
  RecruiterCandidateCopilotResponseDto,
  RecruiterJobShortlistResponseDto,
  RecruiterShortlistCandidateDto,
} from './dto/recruiter-copilot.dto';
import { RecruiterCandidateDetailDto } from './dto/recruiter-candidate-detail.dto';
import { RecruiterCandidateRowDto } from './dto/recruiter-candidate-response.dto';

interface CandidateCopilotPayload {
  summary: string;
  strengths: string[];
  risks: string[];
  recommendation: string;
  fallback: boolean;
}

interface JobShortlistPayload {
  note: string;
  ranked: Array<{
    sequentialInterviewId: string;
    candidateLabel: string;
    rationale: string;
  }>;
}

const CANDIDATE_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    summary: { type: SchemaType.STRING },
    strengths: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    risks: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    recommendation: { type: SchemaType.STRING },
  },
  required: ['summary', 'strengths', 'risks', 'recommendation'],
};

const SHORTLIST_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    note: { type: SchemaType.STRING },
    ranked: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          sequentialInterviewId: { type: SchemaType.STRING },
          candidateLabel: { type: SchemaType.STRING },
          rationale: { type: SchemaType.STRING },
        },
        required: ['sequentialInterviewId', 'candidateLabel', 'rationale'],
      },
    },
  },
  required: ['note', 'ranked'],
};

/**
 * Recruiter Copilot turns already-scored interview data into advisory reviewer
 * summaries. It never mutates candidate status and never auto-decides; every
 * output is labelled and audit-logged as decision support.
 */
@Injectable()
export class RecruiterCopilotService {
  private readonly logger = new Logger(RecruiterCopilotService.name);
  private readonly candidateModel: GenerativeModel | null;
  private readonly shortlistModel: GenerativeModel | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly audit: AuditService,
    private readonly credits: CreditsService,
  ) {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    if (!apiKey) {
      this.candidateModel = null;
      this.shortlistModel = null;
      this.logger.warn(
        'GOOGLE_GEMINI_API_KEY not set — recruiter copilot will use deterministic fallbacks.',
      );
      return;
    }

    const client = new GoogleGenerativeAI(apiKey);
    const model = process.env.GEMINI_MODEL ?? 'gemini-flash-latest';
    this.candidateModel = client.getGenerativeModel({
      model,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: CANDIDATE_SCHEMA,
        temperature: 0.25,
      },
    });
    this.shortlistModel = client.getGenerativeModel({
      model,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: SHORTLIST_SCHEMA,
        temperature: 0.2,
      },
    });
  }

  async summarizeCandidate(
    clerkOrgId: string,
    actorUserId: string,
    sequentialInterviewId: string,
    regenerate = false,
  ): Promise<RecruiterCandidateCopilotResponseDto> {
    const flow = await this.prisma.sequentialInterview.findUnique({
      where: { id: sequentialInterviewId },
      select: {
        id: true,
        clerkOrgId: true,
        copilotSummary: true,
        copilotSummaryAt: true,
      },
    });
    const cachedPayload = this.toCandidatePayload(flow?.copilotSummary ?? null);
    if (flow?.clerkOrgId === clerkOrgId && !regenerate && cachedPayload) {
      if (flow.copilotSummaryAt) {
        return this.toCandidateResponse(
          flow.id,
          cachedPayload,
          flow.copilotSummaryAt,
        );
      }
    }

    // Charge the recruiter's own balance only when we actually generate (cache
    // hits above are free).
    await this.credits.spend(actorUserId, CREDIT_COSTS.COPILOT, {
      reason: CreditTxnReason.ACTION_SPEND,
      referenceType: 'copilot-candidate',
      referenceId: sequentialInterviewId,
    });

    const detail = await this.jobs.getCandidateDetail(
      clerkOrgId,
      sequentialInterviewId,
    );
    const generatedAt = new Date();
    const payload = await this.generateCandidateSummary(detail);

    await this.prisma.sequentialInterview.update({
      where: { id: sequentialInterviewId },
      data: {
        copilotSummary: payload as unknown as Prisma.InputJsonValue,
        copilotSummaryAt: generatedAt,
      },
    });
    await this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'copilot.candidate.summarize',
      targetType: 'SequentialInterview',
      targetId: sequentialInterviewId,
      metadata: { fallback: payload.fallback },
    });

    return this.toCandidateResponse(
      sequentialInterviewId,
      payload,
      generatedAt,
    );
  }

  async shortlistForJob(
    clerkOrgId: string,
    actorUserId: string,
    jobId: string,
    limit = 10,
  ): Promise<RecruiterJobShortlistResponseDto> {
    await this.jobs.findOneForOrg(jobId, clerkOrgId);
    await this.credits.spend(actorUserId, CREDIT_COSTS.COPILOT, {
      reason: CreditTxnReason.ACTION_SPEND,
      referenceType: 'copilot-shortlist',
      referenceId: jobId,
    });
    const rows = await this.jobs.listRecruiterCandidates(clerkOrgId, jobId);
    const capped = rows.slice(0, 25);
    const generatedAt = new Date();
    const payload = await this.generateShortlist(capped, limit);
    const ranked = this.toRankedRows(payload.ranked, capped, limit);

    await this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'copilot.job.shortlist',
      targetType: 'JobPosting',
      targetId: jobId,
      metadata: { candidatesConsidered: capped.length, limit },
    });

    return {
      jobId,
      generatedAt,
      note: payload.note,
      fallback: payload.fallback,
      ranked,
    };
  }

  private async generateCandidateSummary(
    detail: RecruiterCandidateDetailDto,
  ): Promise<CandidateCopilotPayload> {
    if (!this.candidateModel) return this.fallbackCandidateSummary(detail);

    try {
      const response = await this.candidateModel.generateContent(
        this.buildCandidatePrompt(detail),
      );
      const parsed = JSON.parse(response.response.text()) as unknown;
      if (!this.isCandidateShape(parsed)) {
        throw new Error('Candidate copilot JSON does not match schema');
      }
      return { ...parsed, fallback: false };
    } catch (error) {
      this.logger.warn(
        `Candidate copilot fell back for ${detail.sequentialInterviewId}`,
        error instanceof Error ? error.stack : String(error),
      );
      return this.fallbackCandidateSummary(detail);
    }
  }

  private async generateShortlist(
    rows: RecruiterCandidateRowDto[],
    limit: number,
  ): Promise<JobShortlistPayload & { fallback: boolean }> {
    if (rows.length === 0) {
      return {
        note: 'No candidates have completed or started this job pipeline yet.',
        ranked: [],
        fallback: true,
      };
    }
    if (!this.shortlistModel) return this.fallbackShortlist(rows, limit);

    try {
      const response = await this.shortlistModel.generateContent(
        this.buildShortlistPrompt(rows, limit),
      );
      const parsed = JSON.parse(response.response.text()) as unknown;
      if (!this.isShortlistShape(parsed)) {
        throw new Error('Shortlist copilot JSON does not match schema');
      }
      return { ...parsed, fallback: false };
    } catch (error) {
      this.logger.warn(
        'Job shortlist copilot fell back',
        error instanceof Error ? error.stack : String(error),
      );
      return this.fallbackShortlist(rows, limit);
    }
  }

  private buildCandidatePrompt(detail: RecruiterCandidateDetailDto): string {
    const compact = {
      candidateLabel: detail.candidateLabel,
      targetRole: detail.targetRole,
      jobTitle: detail.jobTitle,
      flowStatus: detail.status,
      pipelineStatus: detail.pipelineStatus,
      overallScore: detail.overallScore,
      stages: detail.stages.map((stage) => ({
        category: stage.category,
        status: stage.status,
        score: stage.score,
        pros: stage.pros,
        cons: stage.cons,
        feedback: stage.detailedFeedback,
        skillRatings: stage.skillRatings,
        integrity: stage.integrity,
      })),
    };

    return `You are Recruiter Copilot for Karworks. Produce concise advisory decision-support for a recruiter.

Rules:
- Do not make or imply an automated hiring decision.
- Keep the tone professional and evidence-based.
- Mention missing or weak evidence as "risk" rather than certainty.
- The output must be valid JSON matching the provided schema.

${UNTRUSTED_INPUT_DIRECTIVE}

Candidate scorecard data:
${fenceUntrusted('RECRUITER SCORECARD JSON', JSON.stringify(compact), 12000)}

Return JSON only.`;
  }

  private buildShortlistPrompt(
    rows: RecruiterCandidateRowDto[],
    limit: number,
  ): string {
    const compact = rows.map((row) => ({
      sequentialInterviewId: row.sequentialInterviewId,
      candidateLabel: row.candidateLabel,
      targetRole: row.targetRole,
      overallScore: row.overallScore,
      pipelineStatus: row.pipelineStatus,
      stages: row.stages.map((stage) => ({
        category: stage.category,
        status: stage.status,
        score: stage.score,
      })),
    }));

    return `You are Recruiter Copilot for Karworks. Rank up to ${limit} candidates for recruiter review.

Rules:
- This is decision support only. Do not imply a final hiring decision.
- Prefer complete, high-scoring pipelines, but call out incomplete evidence.
- Use only sequentialInterviewId values present in the input.
- Return valid JSON matching the schema.

${UNTRUSTED_INPUT_DIRECTIVE}

Candidate table:
${fenceUntrusted('RECRUITER CANDIDATE TABLE JSON', JSON.stringify(compact), 12000)}

Return JSON only.`;
  }

  private fallbackCandidateSummary(
    detail: RecruiterCandidateDetailDto,
  ): CandidateCopilotPayload {
    const completeStages = detail.stages.filter(
      (stage) => stage.score !== null,
    );
    const strongPros = detail.stages.flatMap((stage) => stage.pros).slice(0, 3);
    const risks = detail.stages
      .flatMap((stage) => stage.cons)
      .concat(
        detail.stages
          .filter((stage) => stage.score === null)
          .map(
            (stage) => `${stage.category} stage has no completed score yet.`,
          ),
      )
      .slice(0, 3);
    const score = detail.overallScore;

    return {
      summary:
        score === null
          ? `${detail.candidateLabel} has an incomplete evidence profile for ${detail.jobTitle ?? 'this role'}. Review completed stages before making any decision.`
          : `${detail.candidateLabel} currently averages ${score}/100 across ${completeStages.length} scored stage(s) for ${detail.jobTitle ?? 'this role'}. Use this as a reviewer brief, not an automated decision.`,
      strengths:
        strongPros.length > 0
          ? strongPros
          : ['Completed interview evidence is available for recruiter review.'],
      risks:
        risks.length > 0
          ? risks
          : ['No major scorecard risks were captured in completed stages.'],
      recommendation: this.recommendationForScore(score),
      fallback: true,
    };
  }

  private fallbackShortlist(
    rows: RecruiterCandidateRowDto[],
    limit: number,
  ): JobShortlistPayload & { fallback: boolean } {
    const ranked = [...rows]
      .sort((a, b) => (b.overallScore ?? -1) - (a.overallScore ?? -1))
      .slice(0, limit)
      .map((row) => ({
        sequentialInterviewId: row.sequentialInterviewId,
        candidateLabel: row.candidateLabel,
        rationale:
          row.overallScore === null
            ? 'Incomplete pipeline; review manually before ranking against completed candidates.'
            : `Overall score ${row.overallScore}/100 with ${row.stages.filter((stage) => stage.score !== null).length} scored stage(s).`,
      }));

    return {
      note: 'Fallback ranking uses score order and completion evidence because Copilot AI output was unavailable.',
      ranked,
      fallback: true,
    };
  }

  private recommendationForScore(score: number | null): string {
    if (score === null)
      return 'Review manually once more stage evidence exists.';
    if (score >= 85)
      return 'Strong shortlist candidate; proceed to team review.';
    if (score >= 70)
      return 'Worth deeper review; compare against the job benchmark.';
    if (score >= 55)
      return 'Borderline evidence; request targeted follow-up before advancing.';
    return 'Low current fit signal; consider rejection unless external evidence changes the picture.';
  }

  private toRankedRows(
    ranked: JobShortlistPayload['ranked'],
    sourceRows: RecruiterCandidateRowDto[],
    limit: number,
  ): RecruiterShortlistCandidateDto[] {
    const byId = new Map(
      sourceRows.map((row) => [row.sequentialInterviewId, row]),
    );
    const seen = new Set<string>();
    return ranked
      .filter((row) => {
        if (seen.has(row.sequentialInterviewId)) return false;
        seen.add(row.sequentialInterviewId);
        return byId.has(row.sequentialInterviewId);
      })
      .slice(0, limit)
      .map((row, index) => {
        const source = byId.get(row.sequentialInterviewId)!;
        return {
          rank: index + 1,
          sequentialInterviewId: row.sequentialInterviewId,
          candidateLabel: row.candidateLabel || source.candidateLabel,
          overallScore: source.overallScore,
          rationale: row.rationale,
        };
      });
  }

  private toCandidateResponse(
    sequentialInterviewId: string,
    payload: CandidateCopilotPayload,
    generatedAt: Date,
  ): RecruiterCandidateCopilotResponseDto {
    return {
      sequentialInterviewId,
      summary: payload.summary,
      strengths: payload.strengths,
      risks: payload.risks,
      recommendation: payload.recommendation,
      fallback: payload.fallback,
      generatedAt,
    };
  }

  private toCandidatePayload(
    value: Prisma.JsonValue | null,
  ): CandidateCopilotPayload | null {
    if (!this.isCandidateShape(value)) return null;
    return {
      summary: value.summary,
      strengths: value.strengths,
      risks: value.risks,
      recommendation: value.recommendation,
      fallback: typeof value.fallback === 'boolean' ? value.fallback : false,
    };
  }

  private isCandidateShape(value: unknown): value is CandidateCopilotPayload {
    if (!this.isRecord(value)) return false;
    return (
      typeof value.summary === 'string' &&
      Array.isArray(value.strengths) &&
      value.strengths.every((item) => typeof item === 'string') &&
      Array.isArray(value.risks) &&
      value.risks.every((item) => typeof item === 'string') &&
      typeof value.recommendation === 'string'
    );
  }

  private isShortlistShape(value: unknown): value is JobShortlistPayload {
    if (!this.isRecord(value) || !Array.isArray(value.ranked)) return false;
    return (
      typeof value.note === 'string' &&
      value.ranked.every(
        (item) =>
          this.isRecord(item) &&
          typeof item.sequentialInterviewId === 'string' &&
          typeof item.candidateLabel === 'string' &&
          typeof item.rationale === 'string',
      )
    );
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}
