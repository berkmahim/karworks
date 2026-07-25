import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  GoogleGenerativeAI,
  SchemaType,
  type GenerativeModel,
  type Schema,
} from '@google/generative-ai';
import { PrismaService } from '../prisma/prisma.service';
import { GlobalReportResponseDto } from './dto/global-report-response.dto';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';
import { InterviewCategory } from '@prisma/client';
import { retryOnUniqueConflict } from '../common/prisma/retry-on-unique-conflict';
import { NotificationsService } from '../notifications/notifications.service';
import {
  fenceUntrusted,
  UNTRUSTED_INPUT_DIRECTIVE,
} from '../common/llm/untrusted-input';

const PROFILE_INCLUDE = {
  education: true,
  experiences: true,
  projects: true,
  globalReport: true,
} as const;

interface GlobalReportResult {
  technicalIdentity: string;
  skillMatrix: {
    skill: string;
    claimedLevel: string;
    verifiedLevel: string;
    status: string;
  }[];
  growthGap: {
    area: string;
    selfAssessment: string;
    observed: string;
    recommendation: string;
  }[];
  roadmap: string[];
  executiveSummary: string;
}

const GLOBAL_REPORT_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    technicalIdentity: { type: SchemaType.STRING },
    skillMatrix: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          skill: { type: SchemaType.STRING },
          claimedLevel: { type: SchemaType.STRING },
          verifiedLevel: { type: SchemaType.STRING },
          status: { type: SchemaType.STRING },
        },
        required: ['skill', 'claimedLevel', 'verifiedLevel', 'status'],
      },
    },
    growthGap: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          area: { type: SchemaType.STRING },
          selfAssessment: { type: SchemaType.STRING },
          observed: { type: SchemaType.STRING },
          recommendation: { type: SchemaType.STRING },
        },
        required: ['area', 'selfAssessment', 'observed', 'recommendation'],
      },
    },
    roadmap: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    executiveSummary: { type: SchemaType.STRING },
  },
  required: [
    'technicalIdentity',
    'skillMatrix',
    'growthGap',
    'roadmap',
    'executiveSummary',
  ],
};

@Injectable()
export class CompositeService {
  private readonly logger = new Logger(CompositeService.name);
  private readonly reportModel: GenerativeModel | null;
  private readonly reportModelName =
    process.env.GEMINI_MODEL ?? 'gemini-flash-latest';

  constructor(
    private readonly prisma: PrismaService,
    private readonly codingSubmissions: CodingSubmissionService,
    private readonly notifications: NotificationsService,
  ) {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    if (!apiKey) {
      this.logger.warn(
        'GOOGLE_GEMINI_API_KEY not set — global report generation will fail until it is configured.',
      );
      this.reportModel = null;
    } else {
      const client = new GoogleGenerativeAI(apiKey);
      this.reportModel = client.getGenerativeModel({
        model: this.reportModelName,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: GLOBAL_REPORT_SCHEMA,
        },
      });
      this.logger.log(
        `Gemini global-report engine ready (model=${this.reportModelName})`,
      );
    }
  }

  async getReport(userId: string): Promise<GlobalReportResponseDto | null> {
    const report = await this.prisma.globalReport.findUnique({
      where: { userId },
    });
    if (!report) return null;
    return this.toDto(report);
  }

  async generateGlobalReport(userId: string): Promise<GlobalReportResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: PROFILE_INCLUDE,
    });
    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }

    const evaluations = await this.prisma.interviewEvaluation.findMany({
      where: { interview: { candidateId: userId, status: 'COMPLETED' } },
      orderBy: { createdAt: 'desc' },
    });

    // Live-coding interviews don't produce InterviewEvaluation rows —
    // their score comes from CodingSubmission. Pull every completed
    // LIVE_CODING interview the user owns, score each one via the
    // submission service, and keep only those with a non-null score
    // (i.e. the candidate actually hit Submit on at least one problem).
    const codingInterviews = await this.prisma.interview.findMany({
      where: {
        candidateId: userId,
        status: 'COMPLETED',
        category: InterviewCategory.LIVE_CODING,
      },
      select: { id: true },
    });
    const codingScores: number[] = [];
    for (const c of codingInterviews) {
      const s = await this.codingSubmissions.getInterviewCodingScore(c.id);
      // Skip unscored interviews (no final submission yet). Critical:
      // we must NOT push null/zero into the average. The user-facing
      // contract is "only completed interviews count" — an unscored
      // session is incomplete.
      if (s !== null) codingScores.push(s);
    }

    // Need at least one source of signal to produce a report. Both
    // sources empty = nothing to summarise.
    if (evaluations.length === 0 && codingScores.length === 0) {
      throw new NotFoundException(
        'No completed interviews with scores found. Finish at least one ' +
          'voice interview or submit a live-coding session first.',
      );
    }

    // CV + voice-interview channels are voice-specific concepts —
    // averaging them across LIVE_CODING (which has no CV cross-
    // reference and no transcript) would mix incomparable axes. We
    // keep them voice-only; missing voice interviews simply mean
    // these averages are 0 (the global-report DTO documents this).
    const avgCv =
      evaluations.length > 0
        ? Math.round(
            evaluations.reduce((s, e) => s + e.cvScore, 0) / evaluations.length,
          )
        : 0;
    const avgInt =
      evaluations.length > 0
        ? Math.round(
            evaluations.reduce((s, e) => s + e.interviewScore, 0) /
              evaluations.length,
          )
        : 0;

    // Overall is the union average across every kind of interview the
    // user has actually completed. LIVE_CODING contributes its
    // test-pass-rate score; voice interviews contribute their
    // evaluator overallScore. Both are 0-100, both equally weighted
    // per session — a candidate who's done 2 voice + 1 coding has 3
    // entries in the average.
    const overallScoreSources = [
      ...evaluations.map((e) => e.overallScore),
      ...codingScores,
    ];
    const avgAll = Math.round(
      overallScoreSources.reduce((s, x) => s + x, 0) /
        overallScoreSources.length,
    );

    const result = await this.callGemini(user, evaluations, codingScores);

    const saved = await retryOnUniqueConflict(() =>
      this.prisma.globalReport.upsert({
        where: { userId },
        create: {
          userId,
          technicalIdentity: result.technicalIdentity,
          skillMatrix: result.skillMatrix as unknown as Prisma.JsonArray,
          growthGap: result.growthGap as unknown as Prisma.JsonArray,
          roadmap: result.roadmap,
          executiveSummary: result.executiveSummary,
          averageCvScore: avgCv,
          averageInterviewScore: avgInt,
          averageOverallScore: avgAll,
          // Union count across both interview types so the "Based on N
          // interview(s)" line on the report reflects total signal, not
          // just voice signal.
          interviewCount: evaluations.length + codingScores.length,
        },
        update: {
          technicalIdentity: result.technicalIdentity,
          skillMatrix: result.skillMatrix as unknown as Prisma.JsonArray,
          growthGap: result.growthGap as unknown as Prisma.JsonArray,
          roadmap: result.roadmap,
          executiveSummary: result.executiveSummary,
          averageCvScore: avgCv,
          averageInterviewScore: avgInt,
          averageOverallScore: avgAll,
          // Union count across both interview types so the "Based on N
          // interview(s)" line on the report reflects total signal, not
          // just voice signal.
          interviewCount: evaluations.length + codingScores.length,
        },
      }),
    );

    this.logger.log(
      `Global report saved for user ${userId} ` +
        `(${evaluations.length} voice eval(s), ${codingScores.length} coding score(s))`,
    );

    // Best-effort fan-out: tell the candidate their refreshed career report is
    // ready. Never blocks or fails report generation (notify swallows errors).
    await this.notifications.notify({
      userId,
      type: 'GLOBAL_REPORT_READY',
      title: 'Your career report is ready',
      body: `We refreshed your career DNA across ${saved.interviewCount} interview(s). See where you stand.`,
      link: '/reports/global',
    });

    return this.toDto(saved);
  }

  private async callGemini(
    user: Prisma.UserGetPayload<{ include: typeof PROFILE_INCLUDE }>,
    evaluations: {
      cvScore: number;
      interviewScore: number;
      overallScore: number;
      pros: string[];
      cons: string[];
      cvDiscrepancies: string[];
      hiddenStrengths: string[];
      detailedFeedback: string;
    }[],
    codingScores: number[] = [],
  ): Promise<GlobalReportResult> {
    if (!this.reportModel) {
      throw new InternalServerErrorException(
        'GOOGLE_GEMINI_API_KEY is not configured',
      );
    }

    const profileBlock = JSON.stringify(
      {
        targetRole: user.targetRole,
        experienceLevel: user.experienceLevel,
        techStack: user.techStack,
        bio: user.bio,
        education: user.education.map((e) => ({
          school: e.school,
          degree: e.degree,
          fieldOfStudy: e.fieldOfStudy,
        })),
        experiences: user.experiences.map((x) => ({
          company: x.company,
          role: x.role,
          description: x.description,
        })),
        projects: user.projects.map((p) => ({
          name: p.name,
          role: p.role,
          description: p.description,
        })),
      },
      null,
      2,
    );

    const evaluationsSummary = evaluations
      .map((e, i) =>
        [
          `--- Interview ${i + 1} (CV: ${e.cvScore}, Interview: ${e.interviewScore}, Overall: ${e.overallScore}) ---`,
          `Pros: ${e.pros.join('; ')}`,
          `Cons: ${e.cons.join('; ')}`,
          `CV Discrepancies: ${e.cvDiscrepancies.join('; ') || 'None'}`,
          `Hidden Strengths: ${e.hiddenStrengths.join('; ') || 'None'}`,
          `Feedback: ${e.detailedFeedback.slice(0, 500)}`,
        ].join('\n'),
      )
      .join('\n\n');

    const prompt = `You are a senior career advisor synthesising a candidate's complete profile into a "Global Candidate Report."

You have two categories of evidence:
  1. STATIC CLAIMS — the candidate's CV text, declared profile, education, experience, and listed tech stack.
  2. DYNAMIC PERFORMANCE — scores, feedback, discrepancies, and hidden strengths from every AI interview the candidate has completed.

Your output must include:
  - technicalIdentity: A one-sentence label that captures WHO this candidate is (e.g., "Pragmatic .NET Expert with a focus on architecture").
  - skillMatrix: For each skill from the CV/profile, rate their claimed level vs verified level (from interview evidence). Status is one of: VERIFIED, PARTIALLY_VERIFIED, NOT_VERIFIED, EXCEEDS_CLAIM.
  - growthGap: Areas where the candidate's self-assessment diverges from observed performance. Include specific, actionable recommendations.
  - roadmap: 5-8 concrete action items to close the gaps identified. Be specific — name courses, projects, or exercises.
  - executiveSummary: A 3-4 paragraph narrative summary written directly to the candidate (second person).

Be honest but constructive. Base every claim on evidence from the evaluations.
Return only the JSON object defined by the response schema.

${UNTRUSTED_INPUT_DIRECTIVE}

== CANDIDATE PROFILE (declared) ==
${fenceUntrusted('CANDIDATE PROFILE JSON', profileBlock, 12_000)}

== CV TEXT ==
${fenceUntrusted('CANDIDATE CV', user.cvText ?? '(No CV uploaded)', 24_000)}

== INTERVIEW EVALUATIONS (${evaluations.length} voice interview(s)) ==
${fenceUntrusted(
  'MODEL-GENERATED INTERVIEW EVALUATIONS',
  evaluationsSummary ||
    '(No voice interviews on file — base your narrative on the CV / profile / live-coding signal below.)',
  16_000,
)}

== LIVE-CODING SUBMISSIONS (${codingScores.length} session(s)) ==
${
  codingScores.length > 0
    ? `Per-session pass-rate scores (0-100): ${codingScores.join(', ')}. Average: ${Math.round(codingScores.reduce((s, x) => s + x, 0) / codingScores.length)}.`
    : '(No live-coding sessions completed.)'
}`;

    try {
      const response = await this.reportModel.generateContent(prompt);
      const raw = response.response.text();
      if (!raw) {
        throw new InternalServerErrorException(
          'Gemini returned an empty response',
        );
      }
      return JSON.parse(raw) as GlobalReportResult;
    } catch (error) {
      if (error instanceof InternalServerErrorException) throw error;
      this.logger.error('Global report Gemini call failed', error);
      throw new InternalServerErrorException('Report generation failed');
    }
  }

  private toDto(report: {
    id: string;
    userId: string;
    technicalIdentity: string;
    skillMatrix: Prisma.JsonValue;
    growthGap: Prisma.JsonValue;
    roadmap: string[];
    executiveSummary: string;
    averageCvScore: number;
    averageInterviewScore: number;
    averageOverallScore: number;
    interviewCount: number;
    createdAt: Date;
    updatedAt: Date;
  }): GlobalReportResponseDto {
    const dto = new GlobalReportResponseDto();
    dto.id = report.id;
    dto.userId = report.userId;
    dto.technicalIdentity = report.technicalIdentity;
    dto.skillMatrix =
      report.skillMatrix as unknown as GlobalReportResponseDto['skillMatrix'];
    dto.growthGap =
      report.growthGap as unknown as GlobalReportResponseDto['growthGap'];
    dto.roadmap = report.roadmap;
    dto.executiveSummary = report.executiveSummary;
    dto.averageCvScore = report.averageCvScore;
    dto.averageInterviewScore = report.averageInterviewScore;
    dto.averageOverallScore = report.averageOverallScore;
    dto.interviewCount = report.interviewCount;
    dto.createdAt = report.createdAt;
    dto.updatedAt = report.updatedAt;
    return dto;
  }
}
