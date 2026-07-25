import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  AtsIntegration,
  CandidatePipelineStatus,
  CandidateCollaborationType,
  Discipline,
  InterviewCategory,
  InterviewStatus,
  JobInvitation,
  JobInvitationStatus,
  JobPosting,
  JobVisibility,
  JobWorkMode,
  OrganizationAccountStatus,
  Prisma,
  RecruiterCandidateCollaborationItem,
  RecruiterCommunication,
  RecruiterCommunicationType,
  RecruiterOrgSettings,
  SequentialInterviewStatus,
  Specialization,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { retryOnUniqueConflict } from '../common/prisma/retry-on-unique-conflict';
import { csvCell, toCsvRow } from '../common/csv/csv.util';
import { CodingSubmissionService } from '../coding-interview/coding-submission.service';
import { ProblemGenerationQueueService } from '../coding-interview/problem-generation-queue.service';
import { AuditService } from '../audit/audit.service';
import { EmailService } from '../email/email.service';
import { OrgMembersService } from '../org/org-members.service';
import { CreateJobDto } from './dto/create-job.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import {
  JobResponseDto,
  PublicJobListResponseDto,
  PublicJobResponseDto,
} from './dto/job-response.dto';
import {
  CandidateInvitationDto,
  JobInvitationResponseDto,
  PublicJobListQueryDto,
} from './dto/job-invitation.dto';
import {
  RecruiterCandidateRowDto,
  RecruiterCandidateStageDto,
} from './dto/recruiter-candidate-response.dto';
import { BulkUpdateCandidateStatusResponseDto } from './dto/update-candidate-review.dto';
import {
  RecruiterRadarCandidateDto,
  RecruiterRadarResponseDto,
} from './dto/recruiter-radar.dto';
import {
  RecruiterCandidateDetailDto,
  RecruiterStageScorecardDto,
} from './dto/recruiter-candidate-detail.dto';
import { RecruiterAnalyticsResponseDto } from './dto/recruiter-analytics.dto';
import { HiringDefensibilityResponseDto } from './dto/hiring-defensibility.dto';
import { computeDefensibility, type DecisionRow } from './hiring-defensibility';
import {
  BulkInviteCandidatesDto,
  RecruiterCommunicationResponseDto,
  SendCandidateCommunicationDto,
} from './dto/recruiter-communication.dto';
import {
  RecruiterOrgSettingsResponseDto,
  UpdateRecruiterOrgSettingsDto,
} from './dto/recruiter-org-settings.dto';
import {
  CandidateCollaborationItemResponseDto,
  CreateCandidateCollaborationItemDto,
  UpdateCandidateCollaborationItemDto,
} from './dto/candidate-collaboration.dto';
import {
  AtsIntegrationResponseDto,
  UpsertAtsIntegrationDto,
} from './dto/ats-integration.dto';
import {
  expirationFromPreset,
  isJobExpired,
  isJobOpen,
} from './job-expiration';
import { EmailTemplatesService } from './email-templates.service';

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
    recruiterReview: true;
  };
}>;

type JobWithInvitationCount = JobPosting & {
  _count?: { invitations: number };
};

type CandidateInvitationWithJob = JobInvitation & {
  job: Pick<
    JobPosting,
    | 'id'
    | 'title'
    | 'companyName'
    | 'location'
    | 'workMode'
    | 'skills'
    | 'seniority'
    | 'stages'
    | 'status'
    | 'expiresAt'
    | 'adminLocked'
  >;
};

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
    private readonly problemGenerationQueue: ProblemGenerationQueueService,
    private readonly audit: AuditService,
    private readonly email: EmailService,
    private readonly orgMembers: OrgMembersService,
    private readonly emailTemplates: EmailTemplatesService,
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
        companyName: dto.companyName?.trim() || null,
        location: dto.location?.trim() || null,
        workMode: dto.workMode ?? null,
        skills: this.normalizeSkills(dto.skills ?? []),
        description: dto.description.trim(),
        seniority: dto.seniority,
        stages: dto.stages,
        discipline: dto.discipline ?? null,
        specialization: dto.specialization ?? null,
        codingLanguage: dto.codingLanguage ?? null,
        language: dto.language?.trim() || null,
        visibility: dto.visibility ?? JobVisibility.PUBLIC,
        status: 'ACTIVE',
        expiresAt: this.resolveExpiresAt(dto.expiresAt, dto.expirationPreset),
        scorecardTemplate:
          dto.scorecardTemplate !== undefined
            ? (dto.scorecardTemplate as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
      },
    });
    const invitationCount =
      dto.visibility === JobVisibility.PRIVATE && dto.invitedEmails?.length
        ? (
            await this.inviteToJob(
              clerkOrgId,
              createdByUserId,
              job.id,
              dto.invitedEmails,
            )
          ).length
        : 0;
    this.problemGenerationQueue.enqueue(job.id);
    void this.audit.record({
      clerkOrgId,
      actorUserId: createdByUserId,
      action: 'job.create',
      targetType: 'JobPosting',
      targetId: job.id,
      metadata: { title: job.title },
    });
    this.logger.log(`Job ${job.id} created in org ${clerkOrgId}`);
    return this.toResponse(job, invitationCount);
  }

  async findAllForOrg(clerkOrgId: string): Promise<JobResponseDto[]> {
    const jobs = await this.prisma.jobPosting.findMany({
      where: { clerkOrgId },
      include: { _count: { select: { invitations: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return jobs.map((j) => this.toResponse(j));
  }

  async findOneForOrg(id: string, clerkOrgId: string): Promise<JobResponseDto> {
    const job = await this.getOwnedOrThrow(id, clerkOrgId);
    const invitationCount = await this.prisma.jobInvitation.count({
      where: { jobId: job.id },
    });
    return this.toResponse(job, invitationCount);
  }

  async update(
    id: string,
    clerkOrgId: string,
    dto: UpdateJobDto,
  ): Promise<JobResponseDto> {
    await this.getOwnedOrThrow(id, clerkOrgId);

    const data: Prisma.JobPostingUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.companyName !== undefined)
      data.companyName = dto.companyName?.trim() || null;
    if (dto.location !== undefined)
      data.location = dto.location?.trim() || null;
    if (dto.workMode !== undefined) data.workMode = dto.workMode;
    if (dto.skills !== undefined)
      data.skills = this.normalizeSkills(dto.skills);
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
    if (dto.visibility !== undefined) data.visibility = dto.visibility;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.expiresAt !== undefined) {
      data.expiresAt = dto.expiresAt === null ? null : new Date(dto.expiresAt);
    } else if (dto.expirationPreset !== undefined) {
      data.expiresAt = expirationFromPreset(dto.expirationPreset);
    }
    if (dto.scorecardTemplate !== undefined) {
      data.scorecardTemplate =
        dto.scorecardTemplate === null
          ? Prisma.JsonNull
          : (dto.scorecardTemplate as unknown as Prisma.InputJsonValue);
    }

    const updated = await this.prisma.jobPosting.update({
      where: { id },
      data,
    });
    if (dto.invitedEmails?.length) {
      await this.inviteToJob(
        clerkOrgId,
        updated.createdByUserId,
        updated.id,
        dto.invitedEmails,
      );
    }
    if (
      dto.description !== undefined ||
      dto.seniority !== undefined ||
      dto.stages !== undefined ||
      dto.codingLanguage !== undefined
    ) {
      this.problemGenerationQueue.enqueue(updated.id);
    }
    void this.audit.record({
      clerkOrgId,
      actorUserId: updated.createdByUserId,
      action: 'job.update',
      targetType: 'JobPosting',
      targetId: updated.id,
      metadata: { status: updated.status },
    });
    const invitationCount = await this.prisma.jobInvitation.count({
      where: { jobId: updated.id },
    });
    return this.toResponse(updated, invitationCount);
  }

  async remove(id: string, clerkOrgId: string): Promise<void> {
    const job = await this.getOwnedOrThrow(id, clerkOrgId);
    await this.prisma.jobPosting.delete({ where: { id } });
    void this.audit.record({
      clerkOrgId,
      actorUserId: job.createdByUserId,
      action: 'job.delete',
      targetType: 'JobPosting',
      targetId: id,
      metadata: { title: job.title },
    });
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
      companyName: job.companyName,
      location: job.location,
      workMode: job.workMode,
      skills: job.skills,
      description: job.description,
      seniority: job.seniority,
      visibility: job.visibility,
      stages: job.stages,
      language: job.language,
      codingLanguage: job.codingLanguage,
      expiresAt: job.expiresAt,
      open: isJobOpen(job),
      isExpired: isJobExpired(job),
    };
  }

  async listPublicJobs(
    query: PublicJobListQueryDto = {},
  ): Promise<PublicJobListResponseDto> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const search = query.search?.trim();
    const location = query.location?.trim();
    const searchTokenFilters = this.publicJobSearchFilters(search);
    const where: Prisma.JobPostingWhereInput = {
      visibility: JobVisibility.PUBLIC,
      status: 'ACTIVE',
      adminLocked: false,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      ...(query.workMode ? { workMode: query.workMode } : {}),
      ...(location
        ? {
            AND: [
              ...(searchTokenFilters.length > 0 ? searchTokenFilters : []),
              {
                location: { contains: location, mode: 'insensitive' },
              },
            ],
          }
        : searchTokenFilters.length > 0
          ? { AND: searchTokenFilters }
          : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.jobPosting.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.jobPosting.count({ where }),
    ]);
    return {
      rows: rows.map((job) => ({
        id: job.id,
        title: job.title,
        companyName: job.companyName,
        location: job.location,
        workMode: job.workMode,
        skills: job.skills,
        seniority: job.seniority,
        stages: job.stages,
        expiresAt: job.expiresAt,
        open: isJobOpen(job),
        createdAt: job.createdAt,
      })),
      total,
      page,
      pageSize,
    };
  }

  async inviteToJob(
    clerkOrgId: string,
    actorUserId: string,
    jobId: string,
    emails: string[],
  ): Promise<JobInvitationResponseDto[]> {
    const job = await this.getOwnedOrThrow(jobId, clerkOrgId);
    const normalizedEmails = this.normalizeEmails(emails);
    if (normalizedEmails.length === 0) return [];

    const rows = await Promise.all(
      normalizedEmails.map((email) =>
        this.prisma.jobInvitation.upsert({
          where: { jobId_email: { jobId: job.id, email } },
          create: {
            jobId: job.id,
            clerkOrgId,
            email,
            invitedByUserId: actorUserId,
            status: JobInvitationStatus.PENDING,
          },
          update: {
            status: JobInvitationStatus.PENDING,
            invitedByUserId: actorUserId,
          },
        }),
      ),
    );

    await Promise.all(
      normalizedEmails.map((email) => this.sendJobInvitationEmail(job, email)),
    );

    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'job.invitation.send',
      targetType: 'JobPosting',
      targetId: job.id,
      metadata: { count: normalizedEmails.length },
    });

    return rows.map((row) => this.toInvitationResponse(row));
  }

  async listJobInvitations(
    clerkOrgId: string,
    jobId: string,
  ): Promise<JobInvitationResponseDto[]> {
    await this.getOwnedOrThrow(jobId, clerkOrgId);
    const rows = await this.prisma.jobInvitation.findMany({
      where: { clerkOrgId, jobId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toInvitationResponse(row));
  }

  async revokeInvitation(
    clerkOrgId: string,
    actorUserId: string,
    jobId: string,
    invitationId: string,
  ): Promise<JobInvitationResponseDto> {
    await this.getOwnedOrThrow(jobId, clerkOrgId);
    const existing = await this.prisma.jobInvitation.findFirst({
      where: { id: invitationId, clerkOrgId, jobId },
    });
    if (!existing) {
      throw new NotFoundException('Job invitation not found');
    }
    const updated = await this.prisma.jobInvitation.update({
      where: { id: invitationId },
      data: { status: JobInvitationStatus.REVOKED },
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'job.invitation.revoke',
      targetType: 'JobInvitation',
      targetId: invitationId,
      metadata: { jobId },
    });
    return this.toInvitationResponse(updated);
  }

  async listCandidateInvitations(
    candidateId: string,
  ): Promise<CandidateInvitationDto[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: candidateId },
      select: { email: true },
    });
    if (!user) return [];
    const email = this.normalizeEmail(user.email);
    const rows = await this.prisma.jobInvitation.findMany({
      where: {
        email,
        status: { not: JobInvitationStatus.REVOKED },
      },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            companyName: true,
            location: true,
            workMode: true,
            skills: true,
            seniority: true,
            stages: true,
            status: true,
            expiresAt: true,
            adminLocked: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toCandidateInvitation(row));
  }

  async assertJobApplicationAllowed(
    jobId: string,
    candidateId: string,
  ): Promise<{ job: JobPosting; invitation: JobInvitation | null }> {
    const job = await this.prisma.jobPosting.findUnique({
      where: { id: jobId },
    });
    if (!job) {
      throw new NotFoundException(`Job posting ${jobId} not found`);
    }
    if (!isJobOpen(job)) {
      throw new ForbiddenException('This job posting has expired or is closed');
    }
    await this.assertOrganizationAcceptingCandidates(job.clerkOrgId);
    if (job.visibility === JobVisibility.PUBLIC) {
      return { job, invitation: null };
    }

    const user = await this.prisma.user.findUnique({
      where: { id: candidateId },
      select: { email: true },
    });
    if (!user) {
      throw new ForbiddenException('Candidate account is not ready yet');
    }
    const invitation = await this.prisma.jobInvitation.findUnique({
      where: {
        jobId_email: { jobId, email: this.normalizeEmail(user.email) },
      },
    });
    if (!invitation || invitation.status === JobInvitationStatus.REVOKED) {
      throw new ForbiddenException(
        "This posting is invitation-only and this account's email is not on the invite list.",
      );
    }
    return { job, invitation };
  }

  /**
   * Build the immutable interview brief copied into job-linked rooms.
   * Structured posting fields and the recruiter scorecard are included beside
   * the free-text description so no client can silently replace or omit them.
   */
  buildInterviewContext(job: JobPosting): string {
    const scorecard = job.scorecardTemplate
      ? JSON.stringify(job.scorecardTemplate)
      : 'Not configured';
    return [
      `JOB TITLE: ${job.title}`,
      `COMPANY: ${job.companyName ?? 'Not specified'}`,
      `SENIORITY: ${job.seniority}`,
      `EXPLICIT SKILLS: ${job.skills.join(', ') || 'Not specified'}`,
      `DISCIPLINE: ${job.discipline ?? 'Not specified'}`,
      `SPECIALIZATION: ${job.specialization ?? 'Not specified'}`,
      'RECRUITER SCORECARD:',
      scorecard,
      'RECRUITER JOB DESCRIPTION:',
      job.description.trim(),
    ].join('\n');
  }

  async markInvitationAccepted(
    invitationId: string,
    candidateId: string,
    sequentialInterviewId: string,
  ): Promise<void> {
    await this.prisma.jobInvitation.update({
      where: { id: invitationId },
      data: {
        status: JobInvitationStatus.ACCEPTED,
        candidateId,
        sequentialInterviewId,
      },
    });
  }

  /**
   * Recruiter leaderboard read model. Query is org-scoped first, with optional
   * job filtering second. Sorting happens after score derivation so incomplete
   * candidates stay visible but fall below scored candidates.
   */
  async listRecruiterCandidates(
    clerkOrgId: string,
    jobId?: string,
    pipelineStatus?: CandidatePipelineStatus,
  ): Promise<RecruiterCandidateRowDto[]> {
    const flows = await this.prisma.sequentialInterview.findMany({
      where: {
        clerkOrgId,
        ...(jobId ? { jobId } : {}),
        ...(pipelineStatus ? { recruiterReview: { pipelineStatus } } : {}),
      },
      include: {
        candidate: {
          select: { id: true, email: true, targetRole: true },
        },
        job: {
          select: { id: true, title: true },
        },
        recruiterReview: true,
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
        recruiterReview: true,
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
      candidateEmail: flow.candidate.email,
      targetRole: flow.candidate.targetRole,
      jobId: flow.jobId,
      jobTitle: flow.job?.title ?? null,
      status: flow.status,
      difficulty: flow.difficulty,
      overallScore,
      pipelineStatus: flow.recruiterReview?.pipelineStatus ?? 'NEW',
      note: flow.recruiterReview?.note ?? null,
      startedAt: flow.createdAt,
      completedAt: flow.completedAt,
      stages,
    };
  }

  async updateCandidateStatus(
    clerkOrgId: string,
    sequentialInterviewId: string,
    actorUserId: string,
    pipelineStatus: CandidatePipelineStatus,
  ): Promise<RecruiterCandidateDetailDto> {
    await this.getFlowForOrgOrThrow(clerkOrgId, sequentialInterviewId);
    await retryOnUniqueConflict(() =>
      this.prisma.recruiterCandidateReview.upsert({
        where: { sequentialInterviewId },
        create: {
          sequentialInterviewId,
          clerkOrgId,
          updatedByUserId: actorUserId,
          pipelineStatus,
        },
        update: { pipelineStatus, updatedByUserId: actorUserId },
      }),
    );
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'candidate.status.update',
      targetType: 'SequentialInterview',
      targetId: sequentialInterviewId,
      metadata: { pipelineStatus },
    });
    return this.getCandidateDetail(clerkOrgId, sequentialInterviewId);
  }

  /**
   * Move many candidate pipelines to one stage in a single transaction — the
   * kanban's bulk action. Every id is validated to belong to the active org in
   * one query first, so a single cross-tenant id 404s the whole request rather
   * than partially applying. Returns the applied count, not the rows, so the
   * client can re-fetch the board.
   */
  async bulkUpdateCandidateStatus(
    clerkOrgId: string,
    actorUserId: string,
    sequentialInterviewIds: string[],
    pipelineStatus: CandidatePipelineStatus,
  ): Promise<BulkUpdateCandidateStatusResponseDto> {
    const uniqueIds = [...new Set(sequentialInterviewIds)];

    const owned = await this.prisma.sequentialInterview.findMany({
      where: { id: { in: uniqueIds }, clerkOrgId },
      select: { id: true },
    });
    if (owned.length !== uniqueIds.length) {
      throw new NotFoundException('One or more candidate pipelines not found');
    }

    await retryOnUniqueConflict(() =>
      this.prisma.$transaction(
        uniqueIds.map((sequentialInterviewId) =>
          this.prisma.recruiterCandidateReview.upsert({
            where: { sequentialInterviewId },
            create: {
              sequentialInterviewId,
              clerkOrgId,
              updatedByUserId: actorUserId,
              pipelineStatus,
            },
            update: { pipelineStatus, updatedByUserId: actorUserId },
          }),
        ),
      ),
    );

    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'candidate.status.bulk-update',
      targetType: 'SequentialInterview',
      targetId: uniqueIds.join(','),
      metadata: { pipelineStatus, count: uniqueIds.length },
    });

    return { updated: uniqueIds.length, pipelineStatus };
  }

  async updateCandidateNote(
    clerkOrgId: string,
    sequentialInterviewId: string,
    actorUserId: string,
    note: string | null,
  ): Promise<RecruiterCandidateDetailDto> {
    await this.getFlowForOrgOrThrow(clerkOrgId, sequentialInterviewId);
    await retryOnUniqueConflict(() =>
      this.prisma.recruiterCandidateReview.upsert({
        where: { sequentialInterviewId },
        create: {
          sequentialInterviewId,
          clerkOrgId,
          updatedByUserId: actorUserId,
          note,
        },
        update: { note, updatedByUserId: actorUserId },
      }),
    );
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'candidate.note.update',
      targetType: 'SequentialInterview',
      targetId: sequentialInterviewId,
      metadata: { hasNote: Boolean(note) },
    });
    return this.getCandidateDetail(clerkOrgId, sequentialInterviewId);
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
        recruiterReview: true,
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

  async exportCandidatesCsv(
    clerkOrgId: string,
    jobId?: string,
    pipelineStatus?: CandidatePipelineStatus,
  ): Promise<string> {
    const rows = await this.listRecruiterCandidates(
      clerkOrgId,
      jobId,
      pipelineStatus,
    );
    void this.audit.record({
      clerkOrgId,
      actorUserId: 'system',
      action: 'candidates.export.csv',
      targetType: 'CandidateExport',
      targetId: jobId ?? 'all',
      metadata: { pipelineStatus: pipelineStatus ?? null, count: rows.length },
    });
    const header = [
      'candidate',
      'targetRole',
      'jobTitle',
      'pipelineStatus',
      'overallScore',
      'status',
      'startedAt',
      'completedAt',
    ];
    return [
      header.map(csvCell).join(','),
      ...rows.map((row) =>
        toCsvRow([
          row.candidateLabel,
          row.targetRole ?? '',
          row.jobTitle ?? '',
          row.pipelineStatus,
          row.overallScore ?? '',
          row.status,
          row.startedAt.toISOString(),
          row.completedAt?.toISOString() ?? '',
        ]),
      ),
    ].join('\n');
  }

  async getRecruiterAnalytics(
    clerkOrgId: string,
    jobId?: string,
  ): Promise<RecruiterAnalyticsResponseDto> {
    // When `jobId` is passed we still scope `jobs` by the same id so the
    // header tiles (totalJobs / activeJobs / expiredJobs) reflect that
    // ONE posting rather than every posting in the org.
    const jobsWhere = jobId ? { clerkOrgId, id: jobId } : { clerkOrgId };
    const flowsWhere = jobId ? { clerkOrgId, jobId } : { clerkOrgId };
    const [jobs, flows] = await Promise.all([
      this.prisma.jobPosting.findMany({ where: jobsWhere }),
      this.prisma.sequentialInterview.findMany({
        where: flowsWhere,
        include: {
          candidate: {
            select: { id: true, email: true, targetRole: true },
          },
          job: {
            select: { id: true, title: true },
          },
          recruiterReview: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    const rows = await this.shapeCandidateRows(flows);
    const scored = rows
      .map((row) => row.overallScore)
      .filter((score): score is number => score !== null);
    const completedCandidates = rows.filter(
      (row) =>
        row.status === SequentialInterviewStatus.COMPLETED ||
        row.completedAt !== null,
    ).length;

    return {
      totalJobs: jobs.length,
      activeJobs: jobs.filter((job) => isJobOpen(job)).length,
      expiredJobs: jobs.filter((job) => isJobExpired(job)).length,
      totalCandidates: rows.length,
      completedCandidates,
      completionRate:
        rows.length > 0
          ? Math.round((completedCandidates / rows.length) * 100)
          : 0,
      averageScore:
        scored.length > 0
          ? Math.round(
              scored.reduce((sum, score) => sum + score, 0) / scored.length,
            )
          : null,
      pipeline: this.pipelineCounts(rows),
      stages: this.stageAnalytics(rows),
      scoreBuckets: this.scoreBuckets(scored),
      interviewStatuses: this.interviewStatusCounts(rows),
      weeklyActivity: this.weeklyActivity(rows),
    };
  }

  /**
   * Per-job analytics flattened to one CSV row per posting — the most
   * spreadsheet-useful slice of the dashboard data. Columns cover job
   * health (status, expiry), funnel (total / completed / completion %),
   * average overall score, and a per-pipeline-status breakdown. The
   * export itself is recorded in the audit log.
   */
  async exportAnalyticsCsv(
    clerkOrgId: string,
    actorUserId: string,
  ): Promise<string> {
    const [jobs, flows] = await Promise.all([
      this.prisma.jobPosting.findMany({
        where: { clerkOrgId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.sequentialInterview.findMany({
        where: { clerkOrgId },
        include: {
          candidate: { select: { id: true, email: true, targetRole: true } },
          job: { select: { id: true, title: true } },
          recruiterReview: true,
        },
      }),
    ]);
    const rows = await this.shapeCandidateRows(flows);

    const header = [
      'jobTitle',
      'jobStatus',
      'expiresAt',
      'totalCandidates',
      'completedCandidates',
      'completionRate',
      'averageScore',
      'pipeline.NEW',
      'pipeline.SHORTLISTED',
      'pipeline.ADVANCED',
      'pipeline.REJECTED',
      'pipeline.HIRED',
    ];

    const jobLines = jobs.map((job) => {
      const jobRows = rows.filter((row) => row.jobId === job.id);
      const scored = jobRows
        .map((row) => row.overallScore)
        .filter((score): score is number => score !== null);
      const completed = jobRows.filter(
        (row) =>
          row.status === SequentialInterviewStatus.COMPLETED ||
          row.completedAt !== null,
      ).length;
      const statusLabel = isJobExpired(job)
        ? 'EXPIRED'
        : isJobOpen(job)
          ? 'OPEN'
          : 'CLOSED';
      const pipeline = this.pipelineCounts(jobRows);
      const counts = Object.fromEntries(
        pipeline.map((entry) => [entry.status, entry.count] as const),
      ) as Record<CandidatePipelineStatus, number | undefined>;

      return toCsvRow([
        job.title,
        statusLabel,
        job.expiresAt ? job.expiresAt.toISOString() : '',
        jobRows.length,
        completed,
        jobRows.length > 0 ? Math.round((completed / jobRows.length) * 100) : 0,
        scored.length > 0
          ? Math.round(
              scored.reduce((sum, score) => sum + score, 0) / scored.length,
            )
          : '',
        counts.NEW ?? 0,
        counts.SHORTLISTED ?? 0,
        counts.ADVANCED ?? 0,
        counts.REJECTED ?? 0,
        counts.HIRED ?? 0,
      ]);
    });

    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'analytics.export.csv',
      targetType: 'AnalyticsExport',
      targetId: clerkOrgId,
      metadata: { jobCount: jobs.length },
    });

    return [header.map(csvCell).join(','), ...jobLines].join('\n');
  }

  /**
   * Defensible-hiring analytics: does the org's decision-making track the
   * evidence? Reuses the same org-scoped candidate shaping the leaderboard
   * uses (so scores match what recruiters see), then delegates the statistics
   * to the pure `computeDefensibility` and re-attaches candidate identity to
   * each flagged inversion so the UI can link straight to the candidate.
   */
  async getHiringDefensibility(
    clerkOrgId: string,
    jobId?: string,
  ): Promise<HiringDefensibilityResponseDto> {
    const flows = await this.prisma.sequentialInterview.findMany({
      where: jobId ? { clerkOrgId, jobId } : { clerkOrgId },
      include: {
        candidate: { select: { id: true, email: true, targetRole: true } },
        job: { select: { id: true, title: true } },
        recruiterReview: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    const rows = await this.shapeCandidateRows(flows);

    const decisionRows: DecisionRow[] = rows.map((row) => ({
      id: row.sequentialInterviewId,
      overallScore: row.overallScore,
      pipelineStatus: row.pipelineStatus,
    }));
    const result = computeDefensibility(decisionRows);

    // Re-attach identity to the flagged inversions for the UI.
    const byId = new Map(rows.map((row) => [row.sequentialInterviewId, row]));
    const inversions = result.inversions.map((inv) => {
      const candidate = byId.get(inv.id);
      return {
        sequentialInterviewId: inv.id,
        candidateLabel: candidate?.candidateLabel ?? inv.id,
        jobTitle: candidate?.jobTitle ?? null,
        score: inv.score,
        decision: inv.decision as 'advanced' | 'rejected',
        kind: inv.kind,
      };
    });

    return {
      advanced: result.groups.advanced,
      rejected: result.groups.rejected,
      pending: result.groups.pending,
      separation: result.separation,
      coverage: result.coverage,
      inversions,
    };
  }

  async sendCandidateCommunication(
    clerkOrgId: string,
    actorUserId: string,
    dto: SendCandidateCommunicationDto,
  ): Promise<RecruiterCommunicationResponseDto> {
    if (dto.jobId) {
      await this.getOwnedOrThrow(dto.jobId, clerkOrgId);
    }
    if (dto.sequentialInterviewId) {
      await this.getFlowForOrgOrThrow(clerkOrgId, dto.sequentialInterviewId);
    }

    const row = await this.prisma.recruiterCommunication.create({
      data: {
        clerkOrgId,
        jobId: dto.jobId ?? null,
        sequentialInterviewId: dto.sequentialInterviewId ?? null,
        candidateEmail: dto.candidateEmail.toLowerCase(),
        type: dto.type,
        subject: dto.subject.trim(),
        body: dto.body.trim(),
        sentByUserId: actorUserId,
      },
    });
    await this.email.send({
      to: row.candidateEmail,
      subject: row.subject,
      text: row.body,
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'candidate.communication.send',
      targetType: 'RecruiterCommunication',
      targetId: row.id,
      metadata: {
        type: row.type,
        jobId: row.jobId,
        sequentialInterviewId: row.sequentialInterviewId,
      },
    });
    return this.toCommunicationResponse(row);
  }

  async bulkInviteCandidates(
    clerkOrgId: string,
    actorUserId: string,
    dto: BulkInviteCandidatesDto,
  ): Promise<RecruiterCommunicationResponseDto[]> {
    const job = await this.getOwnedOrThrow(dto.jobId, clerkOrgId);
    const appUrl = process.env.FRONTEND_URL ?? process.env.APP_URL ?? '';
    const link = `${appUrl.replace(/\/$/, '')}/interview/sequential/setup?jobId=${job.id}`;
    const explicitSubject = dto.subject?.trim();
    const explicitMessage = dto.message?.trim();
    const defaultTemplate = await this.emailTemplates.getDefaultForType(
      clerkOrgId,
      RecruiterCommunicationType.INVITE,
    );
    const fallbackSubject = `Interview invitation: ${job.title}`;
    const fallbackIntro = `You have been invited to complete the Karworks interview for ${job.title}.`;

    const rows: RecruiterCommunicationResponseDto[] = [];
    for (const candidate of dto.candidates) {
      const rendered = defaultTemplate
        ? this.emailTemplates.render(defaultTemplate, {
            jobTitle: job.title,
            candidateEmail: candidate.email,
            link,
          })
        : null;
      const subject = explicitSubject || rendered?.subject || fallbackSubject;
      const body = explicitMessage
        ? [explicitMessage, '', `Start here: ${link}`].join('\n')
        : rendered?.body ||
          [fallbackIntro, '', `Start here: ${link}`].join('\n');

      rows.push(
        await this.sendCandidateCommunication(clerkOrgId, actorUserId, {
          jobId: job.id,
          candidateEmail: candidate.email,
          type: RecruiterCommunicationType.INVITE,
          subject,
          body,
        }),
      );
    }
    return rows;
  }

  async listCandidateCommunications(
    clerkOrgId: string,
    sequentialInterviewId: string,
  ): Promise<RecruiterCommunicationResponseDto[]> {
    await this.getFlowForOrgOrThrow(clerkOrgId, sequentialInterviewId);
    const rows = await this.prisma.recruiterCommunication.findMany({
      where: { clerkOrgId, sequentialInterviewId },
      orderBy: { sentAt: 'desc' },
    });
    return rows.map((row) => this.toCommunicationResponse(row));
  }

  async getRecruiterOrgSettings(
    clerkOrgId: string,
  ): Promise<RecruiterOrgSettingsResponseDto> {
    const [settings, seatsUsed] = await Promise.all([
      this.ensureOrgSettings(clerkOrgId),
      this.orgMembers.countForOrg(clerkOrgId),
    ]);
    return this.toOrgSettingsResponse(settings, seatsUsed);
  }

  /**
   * Return the org's settings row, lazily creating defaults on first access.
   * Race-safe: `upsert` does SELECT-then-INSERT and is NOT atomic, so two
   * concurrent first-time requests (common on dashboard load) both try to
   * INSERT and the loser hits a P2002 on the unique `clerkOrgId`. We catch
   * that and re-read the row the winner created.
   */
  private async ensureOrgSettings(
    clerkOrgId: string,
  ): Promise<RecruiterOrgSettings> {
    const existing = await this.prisma.recruiterOrgSettings.findUnique({
      where: { clerkOrgId },
    });
    if (existing) return existing;
    try {
      return await this.prisma.recruiterOrgSettings.create({
        data: { clerkOrgId },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const row = await this.prisma.recruiterOrgSettings.findUnique({
          where: { clerkOrgId },
        });
        if (row) return row;
      }
      throw error;
    }
  }

  async updateRecruiterOrgSettings(
    clerkOrgId: string,
    actorUserId: string,
    dto: UpdateRecruiterOrgSettingsDto,
  ): Promise<RecruiterOrgSettingsResponseDto> {
    // Guarantee the row exists (race-safe), then a plain update — avoids the
    // upsert create-path race that can throw P2002 under concurrent access.
    await this.ensureOrgSettings(clerkOrgId);
    const settings = await this.prisma.recruiterOrgSettings.update({
      where: { clerkOrgId },
      data: {
        ...(dto.retentionDays !== undefined
          ? { retentionDays: dto.retentionDays }
          : {}),
        ...(dto.transcriptVisibility !== undefined
          ? { transcriptVisibility: dto.transcriptVisibility }
          : {}),
        ...(dto.exportEnabled !== undefined
          ? { exportEnabled: dto.exportEnabled }
          : {}),
        ...(dto.requireScorecard !== undefined
          ? { requireScorecard: dto.requireScorecard }
          : {}),
        ...(dto.seatLimit !== undefined ? { seatLimit: dto.seatLimit } : {}),
        updatedByUserId: actorUserId,
      },
    });
    const seatsUsed = await this.orgMembers.countForOrg(clerkOrgId);
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'org.settings.update',
      targetType: 'RecruiterOrgSettings',
      targetId: clerkOrgId,
      metadata: {
        retentionDays: settings.retentionDays,
        transcriptVisibility: settings.transcriptVisibility,
        exportEnabled: settings.exportEnabled,
        requireScorecard: settings.requireScorecard,
        seatLimit: settings.seatLimit,
        seatsUsed,
      },
    });
    return this.toOrgSettingsResponse(settings, seatsUsed);
  }

  async listCandidateCollaboration(
    clerkOrgId: string,
    sequentialInterviewId: string,
  ): Promise<CandidateCollaborationItemResponseDto[]> {
    await this.getFlowForOrgOrThrow(clerkOrgId, sequentialInterviewId);
    const rows = await this.prisma.recruiterCandidateCollaborationItem.findMany(
      {
        where: { clerkOrgId, sequentialInterviewId },
        orderBy: { createdAt: 'desc' },
      },
    );
    return rows.map((row) => this.toCollaborationResponse(row));
  }

  async createCandidateCollaborationItem(
    clerkOrgId: string,
    sequentialInterviewId: string,
    actorUserId: string,
    dto: CreateCandidateCollaborationItemDto,
  ): Promise<CandidateCollaborationItemResponseDto> {
    await this.getFlowForOrgOrThrow(clerkOrgId, sequentialInterviewId);
    const row = await this.prisma.recruiterCandidateCollaborationItem.create({
      data: {
        clerkOrgId,
        sequentialInterviewId,
        type: dto.type,
        body: dto.body.trim(),
        assignedToUserId:
          dto.type === CandidateCollaborationType.TASK
            ? (dto.assignedToUserId ?? null)
            : null,
        createdByUserId: actorUserId,
      },
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'candidate.collaboration.create',
      targetType: 'SequentialInterview',
      targetId: sequentialInterviewId,
      metadata: { type: row.type, itemId: row.id },
    });
    return this.toCollaborationResponse(row);
  }

  async updateCandidateCollaborationItem(
    clerkOrgId: string,
    itemId: string,
    actorUserId: string,
    dto: UpdateCandidateCollaborationItemDto,
  ): Promise<CandidateCollaborationItemResponseDto> {
    const item =
      await this.prisma.recruiterCandidateCollaborationItem.findUnique({
        where: { id: itemId },
      });
    if (!item || item.clerkOrgId !== clerkOrgId) {
      throw new NotFoundException('Collaboration item not found');
    }
    const updated =
      await this.prisma.recruiterCandidateCollaborationItem.update({
        where: { id: itemId },
        data: {
          ...(dto.resolved !== undefined ? { resolved: dto.resolved } : {}),
        },
      });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'candidate.collaboration.update',
      targetType: 'RecruiterCandidateCollaborationItem',
      targetId: itemId,
      metadata: { resolved: updated.resolved },
    });
    return this.toCollaborationResponse(updated);
  }

  async listAtsIntegrations(
    clerkOrgId: string,
  ): Promise<AtsIntegrationResponseDto[]> {
    const rows = await this.prisma.atsIntegration.findMany({
      where: { clerkOrgId },
      orderBy: { provider: 'asc' },
    });
    return rows.map((row) => this.toAtsIntegrationResponse(row));
  }

  async upsertAtsIntegration(
    clerkOrgId: string,
    actorUserId: string,
    dto: UpsertAtsIntegrationDto,
  ): Promise<AtsIntegrationResponseDto> {
    const row = await retryOnUniqueConflict(() =>
      this.prisma.atsIntegration.upsert({
        where: {
          clerkOrgId_provider: {
            clerkOrgId,
            provider: dto.provider,
          },
        },
        create: {
          clerkOrgId,
          provider: dto.provider,
          status: dto.status,
          externalTenantId: dto.externalTenantId ?? null,
          createdByUserId: actorUserId,
          updatedByUserId: actorUserId,
        },
        update: {
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.externalTenantId !== undefined
            ? { externalTenantId: dto.externalTenantId || null }
            : {}),
          updatedByUserId: actorUserId,
        },
      }),
    );
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'ats.integration.upsert',
      targetType: 'AtsIntegration',
      targetId: row.id,
      metadata: { provider: row.provider, status: row.status },
    });
    return this.toAtsIntegrationResponse(row);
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

  private async assertOrganizationAcceptingCandidates(
    clerkOrgId: string,
  ): Promise<void> {
    const settings = await this.prisma.recruiterOrgSettings.findUnique({
      where: { clerkOrgId },
      select: { status: true },
    });
    if (settings?.status === OrganizationAccountStatus.SUSPENDED) {
      throw new ForbiddenException(
        'This organization is not accepting candidates right now',
      );
    }
  }

  private async getFlowForOrgOrThrow(
    clerkOrgId: string,
    sequentialInterviewId: string,
  ) {
    const flow = await this.prisma.sequentialInterview.findUnique({
      where: { id: sequentialInterviewId },
      select: { id: true, clerkOrgId: true },
    });
    if (!flow || flow.clerkOrgId !== clerkOrgId) {
      throw new NotFoundException('Candidate pipeline not found');
    }
    return flow;
  }

  private toResponse(
    job: JobWithInvitationCount,
    invitationCount = job._count?.invitations ?? 0,
  ): JobResponseDto {
    return {
      id: job.id,
      clerkOrgId: job.clerkOrgId,
      createdByUserId: job.createdByUserId,
      title: job.title,
      companyName: job.companyName,
      location: job.location,
      workMode: job.workMode,
      skills: job.skills,
      description: job.description,
      seniority: job.seniority,
      visibility: job.visibility,
      stages: job.stages,
      discipline: job.discipline,
      specialization: job.specialization,
      codingLanguage: job.codingLanguage,
      language: job.language,
      status: job.status,
      expiresAt: job.expiresAt,
      scorecardTemplate: job.scorecardTemplate,
      open: isJobOpen(job),
      isExpired: isJobExpired(job),
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      invitationCount,
    };
  }

  private toInvitationResponse(
    invitation: JobInvitation,
  ): JobInvitationResponseDto {
    return {
      id: invitation.id,
      jobId: invitation.jobId,
      clerkOrgId: invitation.clerkOrgId,
      email: invitation.email,
      invitedByUserId: invitation.invitedByUserId,
      candidateId: invitation.candidateId,
      sequentialInterviewId: invitation.sequentialInterviewId,
      status: invitation.status,
      createdAt: invitation.createdAt,
      updatedAt: invitation.updatedAt,
    };
  }

  private toCandidateInvitation(
    invitation: CandidateInvitationWithJob,
  ): CandidateInvitationDto {
    return {
      id: invitation.id,
      jobId: invitation.job.id,
      title: invitation.job.title,
      companyName: invitation.job.companyName,
      location: invitation.job.location,
      workMode: invitation.job.workMode,
      skills: invitation.job.skills,
      seniority: invitation.job.seniority,
      stages: invitation.job.stages,
      status: invitation.status,
      expiresAt: invitation.job.expiresAt,
      open: isJobOpen(invitation.job),
      invitedAt: invitation.createdAt,
    };
  }

  private normalizeEmails(emails: string[]): string[] {
    return Array.from(
      new Set(
        emails
          .map((email) => this.normalizeEmail(email))
          .filter((email) => email.length > 0),
      ),
    );
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private normalizeSkills(skills: string[]): string[] {
    return Array.from(
      new Set(
        skills
          .map((skill) => skill.trim())
          .filter((skill) => skill.length > 0)
          .slice(0, 30),
      ),
    );
  }

  /**
   * Builds a forgiving candidate-directory search. Each token must match at
   * least one meaningful posting field, while tokens may match different
   * fields (for example: "react remote istanbul").
   */
  private publicJobSearchFilters(
    search?: string,
  ): Prisma.JobPostingWhereInput[] {
    if (!search) return [];
    return this.searchTokens(search).map((token) => ({
      OR: [
        { title: { contains: token, mode: 'insensitive' } },
        { companyName: { contains: token, mode: 'insensitive' } },
        { location: { contains: token, mode: 'insensitive' } },
        { description: { contains: token, mode: 'insensitive' } },
        { language: { contains: token, mode: 'insensitive' } },
        { codingLanguage: { contains: token, mode: 'insensitive' } },
        { skills: { hasSome: this.skillSearchVariants(token) } },
        ...this.enumSearchFilters(token),
      ],
    }));
  }

  private searchTokens(search: string): string[] {
    return Array.from(
      new Set(
        search
          .split(/[\s,;/|]+/)
          .map((token) => token.trim())
          .filter((token) => token.length >= 2)
          .slice(0, 8),
      ),
    );
  }

  private skillSearchVariants(token: string): string[] {
    const lower = token.toLowerCase();
    const upper = token.toUpperCase();
    const title = `${lower.slice(0, 1).toUpperCase()}${lower.slice(1)}`;
    return Array.from(new Set([token, lower, upper, title]));
  }

  private enumSearchFilters(token: string): Prisma.JobPostingWhereInput[] {
    const normalized = this.normalizeSearchLabel(token);
    const workModes = Object.values(JobWorkMode).filter((value) =>
      this.normalizeSearchLabel(value).includes(normalized),
    );
    const disciplines = Object.values(Discipline).filter((value) =>
      this.normalizeSearchLabel(value).includes(normalized),
    );
    const specializations = Object.values(Specialization).filter((value) =>
      this.normalizeSearchLabel(value).includes(normalized),
    );

    return [
      ...(workModes.length > 0
        ? [
            {
              workMode: { in: workModes },
            } satisfies Prisma.JobPostingWhereInput,
          ]
        : []),
      ...(disciplines.length > 0
        ? [
            {
              discipline: { in: disciplines },
            } satisfies Prisma.JobPostingWhereInput,
          ]
        : []),
      ...(specializations.length > 0
        ? [
            {
              specialization: { in: specializations },
            } satisfies Prisma.JobPostingWhereInput,
          ]
        : []),
    ];
  }

  private normalizeSearchLabel(value: string): string {
    return value.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  private async sendJobInvitationEmail(
    job: JobPosting,
    candidateEmail: string,
  ): Promise<void> {
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:3001';
    const link = `${frontendUrl}/interview/sequential/setup?jobId=${job.id}`;
    const company = job.companyName?.trim() || 'Karworks recruiter';
    await this.email.send({
      to: candidateEmail,
      subject: `Interview invitation: ${job.title}`,
      text:
        `${company} invited you to complete a Karworks interview for ${job.title}.\n\n` +
        `Start here: ${link}\n\n` +
        'This posting is invitation-only. Sign in with this email address to begin.',
    });
  }

  private resolveExpiresAt(
    expiresAt: string | null | undefined,
    preset: '14d' | '30d' | '60d' | '90d' | undefined,
  ): Date | null {
    if (expiresAt === null) return null;
    if (expiresAt !== undefined) return new Date(expiresAt);
    if (preset !== undefined) return expirationFromPreset(preset);
    return null;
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
        candidateEmail: flow.candidate.email,
        targetRole: flow.candidate.targetRole,
        jobId: flow.jobId,
        jobTitle: flow.job?.title ?? null,
        status: flow.status,
        difficulty: flow.difficulty,
        overallScore,
        pipelineStatus: flow.recruiterReview?.pipelineStatus ?? 'NEW',
        note: flow.recruiterReview?.note ?? null,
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
          integrity: isCoding
            ? await this.codingSubmissions.getInterviewIntegritySignals(
                interview.id,
              )
            : null,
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
    if (category === InterviewCategory.AI_USAGE) return 2;
    if (category === InterviewCategory.ENGLISH_PROFICIENCY) return 3;
    if (category === InterviewCategory.LIVE_CODING) return 4;
    return 5;
  }

  private pipelineCounts(
    rows: RecruiterCandidateRowDto[],
  ): Array<{ status: CandidatePipelineStatus; count: number }> {
    const statuses: CandidatePipelineStatus[] = [
      CandidatePipelineStatus.NEW,
      CandidatePipelineStatus.SHORTLISTED,
      CandidatePipelineStatus.ADVANCED,
      CandidatePipelineStatus.REJECTED,
      CandidatePipelineStatus.HIRED,
    ];
    return statuses.map((status) => ({
      status,
      count: rows.filter((row) => row.pipelineStatus === status).length,
    }));
  }

  private stageAnalytics(rows: RecruiterCandidateRowDto[]) {
    const categories = [
      InterviewCategory.HR,
      InterviewCategory.TECHNICAL,
      InterviewCategory.AI_USAGE,
      InterviewCategory.ENGLISH_PROFICIENCY,
      InterviewCategory.LIVE_CODING,
    ];
    return categories.map((category) => {
      const stages = rows.flatMap((row) =>
        row.stages.filter((stage) => stage.category === category),
      );
      const scores = stages
        .map((stage) => stage.score)
        .filter((score): score is number => score !== null);
      return {
        category,
        total: stages.length,
        completed: scores.length,
        averageScore:
          scores.length > 0
            ? Math.round(
                scores.reduce((sum, score) => sum + score, 0) / scores.length,
              )
            : null,
      };
    });
  }

  private scoreBuckets(scores: number[]) {
    const buckets = [
      { label: '0-49', min: 0, max: 49 },
      { label: '50-69', min: 50, max: 69 },
      { label: '70-84', min: 70, max: 84 },
      { label: '85-100', min: 85, max: 100 },
    ];
    return buckets.map((bucket) => ({
      label: bucket.label,
      count: scores.filter(
        (score) => score >= bucket.min && score <= bucket.max,
      ).length,
    }));
  }

  private interviewStatusCounts(rows: RecruiterCandidateRowDto[]) {
    const statuses = [
      SequentialInterviewStatus.IN_PROGRESS,
      SequentialInterviewStatus.COMPLETED,
      SequentialInterviewStatus.ABANDONED,
    ];
    return statuses.map((status) => ({
      status,
      count: rows.filter((row) => row.status === status).length,
    }));
  }

  /** Width of the rolling window for the dashboard time-series chart. */
  private static readonly WEEKLY_ACTIVITY_WINDOW_WEEKS = 12;

  /**
   * Roll the candidate rows up into a fixed-width weekly time series for
   * trend charts. We always emit the last N weeks (oldest first) — even
   * empty weeks — so the chart has stable x-axis ticks regardless of how
   * much data the org has accumulated. Weeks are bucketed by Monday-of-
   * week UTC (ISO 8601 alignment) which matches what almost every BI
   * tool expects when joining external date dimensions.
   */
  private weeklyActivity(rows: RecruiterCandidateRowDto[]): {
    weekStart: string;
    started: number;
    completed: number;
    averageScore: number | null;
  }[] {
    const N = JobsService.WEEKLY_ACTIVITY_WINDOW_WEEKS;
    const now = new Date();
    const currentWeekStart = this.mondayUtc(now);
    // Allocate the buckets oldest-first so the chart's x-axis renders
    // left-to-right naturally.
    const buckets = Array.from({ length: N }, (_unused, i) => {
      const start = new Date(currentWeekStart);
      start.setUTCDate(start.getUTCDate() - 7 * (N - 1 - i));
      return {
        weekStart: start,
        started: 0,
        completed: 0,
        scoredSum: 0,
        scoredCount: 0,
      };
    });
    const earliest = buckets[0].weekStart.getTime();

    const indexFor = (date: Date): number => {
      const t = date.getTime();
      if (t < earliest) return -1; // older than window — skip
      const weekStart = this.mondayUtc(date).getTime();
      const idx = Math.round(
        (weekStart - earliest) / (7 * 24 * 60 * 60 * 1000),
      );
      return idx >= 0 && idx < N ? idx : -1;
    };

    for (const row of rows) {
      const startedIdx = indexFor(row.startedAt);
      if (startedIdx >= 0) buckets[startedIdx].started += 1;
      if (row.completedAt) {
        const completedIdx = indexFor(row.completedAt);
        if (completedIdx >= 0) {
          buckets[completedIdx].completed += 1;
          if (row.overallScore !== null) {
            buckets[completedIdx].scoredSum += row.overallScore;
            buckets[completedIdx].scoredCount += 1;
          }
        }
      }
    }

    return buckets.map((b) => ({
      weekStart: b.weekStart.toISOString(),
      started: b.started,
      completed: b.completed,
      averageScore:
        b.scoredCount > 0 ? Math.round(b.scoredSum / b.scoredCount) : null,
    }));
  }

  /** Monday-of-week (UTC, 00:00) for the given date — ISO 8601 alignment. */
  private mondayUtc(date: Date): Date {
    const d = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
    // getUTCDay returns 0 (Sun) … 6 (Sat). Shift so Monday = 0.
    const dow = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - dow);
    return d;
  }

  private toCommunicationResponse(
    row: RecruiterCommunication,
  ): RecruiterCommunicationResponseDto {
    return {
      id: row.id,
      clerkOrgId: row.clerkOrgId,
      jobId: row.jobId,
      sequentialInterviewId: row.sequentialInterviewId,
      candidateEmail: row.candidateEmail,
      type: row.type,
      subject: row.subject,
      body: row.body,
      sentByUserId: row.sentByUserId,
      sentAt: row.sentAt,
    };
  }

  private toOrgSettingsResponse(
    settings: RecruiterOrgSettings,
    seatsUsed: number,
  ): RecruiterOrgSettingsResponseDto {
    return {
      clerkOrgId: settings.clerkOrgId,
      retentionDays: settings.retentionDays,
      transcriptVisibility: settings.transcriptVisibility,
      exportEnabled: settings.exportEnabled,
      requireScorecard: settings.requireScorecard,
      seatLimit: settings.seatLimit,
      seatsUsed,
      updatedByUserId: settings.updatedByUserId,
      updatedAt: settings.updatedAt,
      createdAt: settings.createdAt,
    };
  }

  private toCollaborationResponse(
    row: RecruiterCandidateCollaborationItem,
  ): CandidateCollaborationItemResponseDto {
    return {
      id: row.id,
      sequentialInterviewId: row.sequentialInterviewId,
      clerkOrgId: row.clerkOrgId,
      type: row.type,
      body: row.body,
      assignedToUserId: row.assignedToUserId,
      resolved: row.resolved,
      createdByUserId: row.createdByUserId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private toAtsIntegrationResponse(
    row: AtsIntegration,
  ): AtsIntegrationResponseDto {
    return {
      id: row.id,
      clerkOrgId: row.clerkOrgId,
      provider: row.provider,
      status: row.status,
      externalTenantId: row.externalTenantId,
      lastSyncAt: row.lastSyncAt,
      // Expose only whether credentials exist — never the ciphertext.
      hasCredentials: Boolean(row.encryptedCredentials),
      lastError: row.lastError,
      createdByUserId: row.createdByUserId,
      updatedByUserId: row.updatedByUserId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
