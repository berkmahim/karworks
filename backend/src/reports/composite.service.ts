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

  constructor(private readonly prisma: PrismaService) {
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

    if (evaluations.length === 0) {
      throw new NotFoundException(
        'No completed interview evaluations found. Complete at least one interview first.',
      );
    }

    const avgCv = Math.round(
      evaluations.reduce((s, e) => s + e.cvScore, 0) / evaluations.length,
    );
    const avgInt = Math.round(
      evaluations.reduce((s, e) => s + e.interviewScore, 0) /
        evaluations.length,
    );
    const avgAll = Math.round(
      evaluations.reduce((s, e) => s + e.overallScore, 0) / evaluations.length,
    );

    const result = await this.callGemini(user, evaluations);

    const saved = await this.prisma.globalReport.upsert({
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
        interviewCount: evaluations.length,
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
        interviewCount: evaluations.length,
      },
    });

    this.logger.log(
      `Global report saved for user ${userId} (${evaluations.length} evaluations)`,
    );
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
  - technicalIdentity: A one-sentence label that captures WHO this candidate is (e.g., "Pragmatic .NET Expert with a focus on System Design").
  - skillMatrix: For each skill from the CV/profile, rate their claimed level vs verified level (from interview evidence). Status is one of: VERIFIED, PARTIALLY_VERIFIED, NOT_VERIFIED, EXCEEDS_CLAIM.
  - growthGap: Areas where the candidate's self-assessment diverges from observed performance. Include specific, actionable recommendations.
  - roadmap: 5-8 concrete action items to close the gaps identified. Be specific — name courses, projects, or exercises.
  - executiveSummary: A 3-4 paragraph narrative summary written directly to the candidate (second person).

Be honest but constructive. Base every claim on evidence from the evaluations.
Return only the JSON object defined by the response schema.

== CANDIDATE PROFILE (declared) ==
${profileBlock}

== CV TEXT ==
${user.cvText ?? '(No CV uploaded)'}

== INTERVIEW EVALUATIONS (${evaluations.length} total) ==
${evaluationsSummary}`;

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
