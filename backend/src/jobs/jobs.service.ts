import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  InterviewCategory,
  InterviewStatus,
  JobPosting,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';
import { CreateJobDto } from './dto/create-job.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { JobResponseDto, PublicJobResponseDto } from './dto/job-response.dto';
import {
  RecruiterCandidateRowDto,
  RecruiterCandidateStageDto,
} from './dto/recruiter-candidate-response.dto';
import {
  RecruiterRadarCandidateDto,
  RecruiterRadarResponseDto,
} from './dto/recruiter-radar.dto';
import {
  RecruiterCandidateDetailDto,
  RecruiterStageScorecardDto,
} from './dto/recruiter-candidate-detail.dto';

const INTERVIEW_WITH_EVALUATION_INCLUDE = {
  evaluation: true,
} satisfies Prisma.InterviewInclude;

type InterviewWithEvaluation = Prisma.InterviewGetPayload<{
  include: typeof INTERVIEW_WITH_EVALUATION_INCLUDE;
}>;

type CandidateFlow = Prisma.SequentialInterviewGetPayload<{
  include: {
    candidate: {
      select: {
        id: true;
        email: true;
        targetRole: true;
      };
    };
    job: {
      select: {
        id: true;
        title: true;
      };
    };
  };
}>;

interface SkillRatingShape {
  skill: string;
  score: number;
}

/**
 * Owns job-posting persistence for the recruiter panel.
 *
 * Tenancy invariant: every recruiter-facing method takes `clerkOrgId` and
 * scopes its query by it. A posting is only ever found, updated, or deleted
 * when it belongs to the caller's organization — cross-tenant access surfaces
 * as a 404 (we never confirm a posting exists in another org).
 */
@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly codingSubmissions: CodingSubmissionService,
  ) {}

  async create(
    clerkOrgId: string,
    createdByUserId: string,
    dto: CreateJobDto,
  ): Promise<JobResponseDto> {
    const job = await this.prisma.jobPosting.create({
      data: {
        clerkOrgId,
        createdByUserId,
        title: dto.title.trim(),
        description: dto.description.trim(),
        seniority: dto.seniority,
        stages: dto.stages,
        discipline: dto.discipline ?? null,
        specialization: dto.specialization ?? null,
        codingLanguage: dto.codingLanguage ?? null,
        language: dto.language?.trim() || null,
        status: 'ACTIVE',
      },
    });
    this.logger.log(`Job ${job.id} created in org ${clerkOrgId}`);
    return this.toResponse(job);
  }

  async findAllForOrg(clerkOrgId: string): Promise<JobResponseDto[]> {
    const jobs = await this.prisma.jobPosting.findMany({
      where: { clerkOrgId },
      orderBy: { createdAt: 'desc' },
    });
    return jobs.map((j) => this.toResponse(j));
  }

  async findOneForOrg(id: string, clerkOrgId: string): Promise<JobResponseDto> {
    return this.toResponse(await this.getOwnedOrThrow(id, clerkOrgId));
  }

  async update(
    id: string,
    clerkOrgId: string,
    dto: UpdateJobDto,
  ): Promise<JobResponseDto> {
    await this.getOwnedOrThrow(id, clerkOrgId);

    const data: Prisma.JobPostingUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.description !== undefined)
      data.description = dto.description.trim();
    if (dto.seniority !== undefined) data.seniority = dto.seniority;
    if (dto.stages !== undefined) data.stages = dto.stages;
    if (dto.discipline !== undefined) data.discipline = dto.discipline;
    if (dto.specialization !== undefined)
      data.specialization = dto.specialization;
    if (dto.codingLanguage !== undefined)
      data.codingLanguage = dto.codingLanguage;
    if (dto.language !== undefined)
      data.language = dto.language?.trim() || null;
    if (dto.status !== undefined) data.status = dto.status;

    const updated = await this.prisma.jobPosting.update({
      where: { id },
      data,
    });
    return this.toResponse(updated);
  }

  async remove(id: string, clerkOrgId: string): Promise<void> {
    await this.getOwnedOrThrow(id, clerkOrgId);
    await this.prisma.jobPosting.delete({ where: { id } });
    this.logger.log(`Job ${id} deleted from org ${clerkOrgId}`);
  }

  /**
   * Candidate-facing read for the magic-link landing. No tenant scoping (the
   * link is the bearer of intent), but only the public projection is returned
   * and a missing posting is a 404.
   */
  async findPublic(id: string): Promise<PublicJobResponseDto> {
    const job = await this.prisma.jobPosting.findUnique({ where: { id } });
    if (!job) {
      throw new NotFoundException('Job posting not found');
    }
    return {
      id: job.id,
      title: job.title,
      description: job.description,
      seniority: job.seniority,
      stages: job.stages,
      language: job.language,
      codingLanguage: job.codingLanguage,
      open: job.status === 'ACTIVE',
    };
  }

  /**
   * Recruiter leaderboard read model. Query is org-scoped first, with optional
   * job filtering second. Sorting happens after score derivation so incomplete
   * candidates stay visible but fall below scored candidates.
   */
  async listRecruiterCandidates(
    clerkOrgId: string,
    jobId?: string,
  ): Promise<RecruiterCandidateRowDto[]> {
    const flows = await this.prisma.sequentialInterview.findMany({
      where: {
        clerkOrgId,
        ...(jobId ? { jobId } : {}),
      },
      include: {
        candidate: {
          select: { id: true, email: true, targetRole: true },
        },
        job: {
          select: { id: true, title: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows = await this.shapeCandidateRows(flows);
    return rows.sort((a, b) => {
      if (a.overallScore === null && b.overallScore === null) {
        return b.startedAt.getTime() - a.startedAt.getTime();
      }
      if (a.overallScore === null) return 1;
      if (b.overallScore === null) return -1;
      return b.overallScore - a.overallScore;
    });
  }

  /**
   * Full drill-down for one candidate pipeline: the rolled-up header plus a
   * scorecard per stage (scores, strengths/weaknesses, detailed feedback and
   * skill axes). Org-scoped — a flow from another tenant (or a bad id) is a
   * 404, so existence never leaks across organizations.
   */
  async getCandidateDetail(
    clerkOrgId: string,
    sequentialInterviewId: string,
  ): Promise<RecruiterCandidateDetailDto> {
    const flow = await this.prisma.sequentialInterview.findUnique({
      where: { id: sequentialInterviewId },
      include: {
        candidate: { select: { id: true, email: true, targetRole: true } },
        job: { select: { id: true, title: true } },
      },
    });
    if (!flow || flow.clerkOrgId !== clerkOrgId) {
      throw new NotFoundException('Candidate pipeline not found');
    }

    const interviews = await this.interviewsForFlows([flow]);
    const codingScores = await this.codingScoreMap(interviews);
    const stages = await this.shapeStageScorecards(
      this.interviewsByParent(interviews).get(flow.id) ?? [],
      codingScores,
    );

    const scored = stages
      .map((s) => s.score)
      .filter((s): s is number => s !== null);
    const overallScore =
      scored.length > 0
        ? Math.round(scored.reduce((sum, s) => sum + s, 0) / scored.length)
        : null;

    return {
      sequentialInterviewId: flow.id,
      candidateId: flow.candidateId,
      candidateLabel: this.candidateLabel(flow),
      targetRole: flow.candidate.targetRole,
      jobId: flow.jobId,
      jobTitle: flow.job?.title ?? null,
      status: flow.status,
      difficulty: flow.difficulty,
      overallScore,
      startedAt: flow.createdAt,
      completedAt: flow.completedAt,
      stages,
    };
  }

  /**
   * Batch radar read model for comparing 2-3 candidates. Every requested
   * flow must belong to the caller's org; otherwise we return a 404 rather
   * than revealing which id crossed a tenant boundary.
   */
  async compareCandidateRadars(
    clerkOrgId: string,
    sequentialInterviewIds: string[],
  ): Promise<RecruiterRadarResponseDto> {
    const uniqueIds = [...new Set(sequentialInterviewIds)];
    const flows = await this.prisma.sequentialInterview.findMany({
      where: {
        clerkOrgId,
        id: { in: uniqueIds },
      },
      include: {
        candidate: {
          select: { id: true, email: true, targetRole: true },
        },
        job: {
          select: { id: true, title: true },
        },
      },
    });
    if (flows.length !== uniqueIds.length) {
      throw new NotFoundException('One or more candidate flows were not found');
    }

    const interviews = await this.interviewsForFlows(flows);
    const byParent = this.interviewsByParent(interviews);
    const candidates = await Promise.all(
      flows.map(async (flow) =>
        this.shapeRadarCandidate(flow, byParent.get(flow.id) ?? []),
      ),
    );
    const skills = [
      ...new Set(
        candidates.flatMap((candidate) => candidate.axes.map((a) => a.skill)),
      ),
    ].sort((a, b) => a.localeCompare(b));

    return {
      skills,
      candidates: candidates.map((candidate) => ({
        ...candidate,
        axes: skills.map((skill) => ({
          skill,
          score:
            candidate.axes.find((axis) => axis.skill === skill)?.score ?? 0,
        })),
      })),
    };
  }

  /**
   * Fetch a posting and assert it belongs to the caller's org. Returns 404 on
   * both "missing" and "belongs to another tenant" so existence never leaks
   * across organizations.
   */
  private async getOwnedOrThrow(
    id: string,
    clerkOrgId: string,
  ): Promise<JobPosting> {
    const job = await this.prisma.jobPosting.findUnique({ where: { id } });
    if (!job || job.clerkOrgId !== clerkOrgId) {
      throw new NotFoundException('Job posting not found');
    }
    return job;
  }

  private toResponse(job: JobPosting): JobResponseDto {
    return {
      id: job.id,
      clerkOrgId: job.clerkOrgId,
      createdByUserId: job.createdByUserId,
      title: job.title,
      description: job.description,
      seniority: job.seniority,
      stages: job.stages,
      discipline: job.discipline,
      specialization: job.specialization,
      codingLanguage: job.codingLanguage,
      language: job.language,
      status: job.status,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    };
  }

  private async shapeCandidateRows(
    flows: CandidateFlow[],
  ): Promise<RecruiterCandidateRowDto[]> {
    const interviews = await this.interviewsForFlows(flows);
    const byParent = this.interviewsByParent(interviews);
    // Resolve every coding stage's score in ONE query (was an N+1 per row).
    const codingScores = await this.codingScoreMap(interviews);

    return flows.map((flow) => {
      const stages = this.shapeStages(
        byParent.get(flow.id) ?? [],
        codingScores,
      );
      const scored = stages
        .map((stage) => stage.score)
        .filter((score): score is number => score !== null);
      const overallScore =
        scored.length > 0
          ? Math.round(
              scored.reduce((sum, score) => sum + score, 0) / scored.length,
            )
          : null;

      return {
        sequentialInterviewId: flow.id,
        candidateId: flow.candidateId,
        candidateLabel: this.candidateLabel(flow),
        targetRole: flow.candidate.targetRole,
        jobId: flow.jobId,
        jobTitle: flow.job?.title ?? null,
        status: flow.status,
        difficulty: flow.difficulty,
        overallScore,
        stages,
        startedAt: flow.createdAt,
        completedAt: flow.completedAt,
      };
    });
  }

  /** Batch-resolve coding-stage scores for a set of interviews (one query). */
  private async codingScoreMap(
    interviews: InterviewWithEvaluation[],
  ): Promise<Map<string, number | null>> {
    const codingIds = interviews
      .filter((i) => i.category === InterviewCategory.LIVE_CODING)
      .map((i) => i.id);
    return this.codingSubmissions.getInterviewCodingScores(codingIds);
  }

  private async interviewsForFlows(
    flows: CandidateFlow[],
  ): Promise<InterviewWithEvaluation[]> {
    const flowIds = flows.map((flow) => flow.id);
    if (flowIds.length === 0) return [];
    return this.prisma.interview.findMany({
      where: {
        sequentialInterviewId: { in: flowIds },
      },
      include: INTERVIEW_WITH_EVALUATION_INCLUDE,
    });
  }

  private interviewsByParent(
    interviews: InterviewWithEvaluation[],
  ): Map<string, InterviewWithEvaluation[]> {
    const map = new Map<string, InterviewWithEvaluation[]>();
    for (const interview of interviews) {
      if (!interview.sequentialInterviewId) continue;
      const existing = map.get(interview.sequentialInterviewId) ?? [];
      existing.push(interview);
      map.set(interview.sequentialInterviewId, existing);
    }
    return map;
  }

  private shapeStages(
    interviews: InterviewWithEvaluation[],
    codingScores: Map<string, number | null>,
  ): RecruiterCandidateStageDto[] {
    return [...interviews]
      .sort(
        (a, b) =>
          this.categoryOrder(a.category) - this.categoryOrder(b.category),
      )
      .map((interview) => {
        const score =
          interview.category === InterviewCategory.LIVE_CODING
            ? (codingScores.get(interview.id) ?? null)
            : (interview.evaluation?.overallScore ?? null);
        return {
          category: interview.category,
          status: score !== null ? InterviewStatus.COMPLETED : interview.status,
          interviewId: interview.id,
          score,
        };
      });
  }

  /**
   * Like `shapeStages`, but enriched for the candidate drill-down: each stage
   * carries its strengths/weaknesses, detailed feedback and skill axes.
   * Voice stages read from the InterviewEvaluation; the coding stage has no
   * evaluation row, so its score + skill axes come from the code review
   * (pros/cons/feedback stay empty there).
   */
  private async shapeStageScorecards(
    interviews: InterviewWithEvaluation[],
    codingScores: Map<string, number | null>,
  ): Promise<RecruiterStageScorecardDto[]> {
    const ordered = [...interviews].sort(
      (a, b) => this.categoryOrder(a.category) - this.categoryOrder(b.category),
    );
    return Promise.all(
      ordered.map(async (interview) => {
        const isCoding = interview.category === InterviewCategory.LIVE_CODING;
        const evaluation = interview.evaluation;
        const score = isCoding
          ? (codingScores.get(interview.id) ?? null)
          : (evaluation?.overallScore ?? null);
        return {
          category: interview.category,
          status: score !== null ? InterviewStatus.COMPLETED : interview.status,
          interviewId: interview.id,
          score,
          pros: evaluation?.pros ?? [],
          cons: evaluation?.cons ?? [],
          detailedFeedback: evaluation?.detailedFeedback ?? null,
          skillRatings: isCoding
            ? await this.codingSkillRatings(interview.id)
            : this.skillRatings(evaluation?.skillRatings),
        };
      }),
    );
  }

  private async shapeRadarCandidate(
    flow: CandidateFlow,
    interviews: InterviewWithEvaluation[],
  ): Promise<RecruiterRadarCandidateDto> {
    const ratings: SkillRatingShape[] = [];
    for (const interview of interviews) {
      if (interview.category === InterviewCategory.LIVE_CODING) {
        ratings.push(...(await this.codingSkillRatings(interview.id)));
      } else {
        ratings.push(...this.skillRatings(interview.evaluation?.skillRatings));
      }
    }

    const grouped = new Map<string, number[]>();
    for (const rating of ratings) {
      const scores = grouped.get(rating.skill) ?? [];
      scores.push(rating.score);
      grouped.set(rating.skill, scores);
    }

    return {
      sequentialInterviewId: flow.id,
      candidateId: flow.candidateId,
      candidateLabel: this.candidateLabel(flow),
      axes: [...grouped.entries()]
        .map(([skill, scores]) => ({
          skill,
          score: Math.round(
            scores.reduce((sum, score) => sum + score, 0) / scores.length,
          ),
        }))
        .sort((a, b) => a.skill.localeCompare(b.skill)),
    };
  }

  private async codingSkillRatings(
    interviewId: string,
  ): Promise<SkillRatingShape[]> {
    const submissions = await this.prisma.codingSubmission.findMany({
      where: { interviewId, isFinal: true },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: { codeReview: true },
    });
    return submissions.flatMap((submission) =>
      this.skillRatings(
        this.isRecord(submission.codeReview)
          ? submission.codeReview.skillRatings
          : null,
      ),
    );
  }

  private skillRatings(value: unknown): SkillRatingShape[] {
    if (!Array.isArray(value)) return [];
    const ratings: SkillRatingShape[] = [];
    for (const item of value) {
      if (!this.isRecord(item)) continue;
      const skill = item.skill;
      const score = item.score;
      if (
        typeof skill === 'string' &&
        typeof score === 'number' &&
        Number.isFinite(score)
      ) {
        ratings.push({
          skill,
          score: Math.max(0, Math.min(100, Math.round(score))),
        });
      }
    }
    return ratings;
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private candidateLabel(flow: CandidateFlow): string {
    return flow.candidate.email.split('@')[0] || flow.candidateId;
  }

  private categoryOrder(category: InterviewCategory): number {
    if (category === InterviewCategory.HR) return 0;
    if (category === InterviewCategory.TECHNICAL) return 1;
    if (category === InterviewCategory.LIVE_CODING) return 2;
    return 3;
  }
}
