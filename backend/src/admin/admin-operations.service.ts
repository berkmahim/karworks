import { Injectable, NotFoundException } from '@nestjs/common';
import {
  CandidatePipelineStatus,
  Interview,
  InterviewEvaluation,
  OrganizationAccountStatus,
  Prisma,
  RecruiterOrgSettings,
  UserRole,
} from '@prisma/client';
import { retryOnUniqueConflict } from '../common/prisma/retry-on-unique-conflict';
import { OrgMembersService } from '../org/org-members.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  adminAuditActor,
  adminReferenceId,
  type PlatformAdminActor,
} from './admin-actor';
import {
  AdminCandidateDetailDto,
  AdminCandidateListResponseDto,
  AdminCandidateQueryDto,
  AdminCandidateRowDto,
  AdminJobStatusResponseDto,
  AdminOrgSettingsResponseDto,
  AdminRecruiterListResponseDto,
  AdminRecruiterQueryDto,
  AdminRecruiterRowDto,
  AdminUpdateCandidateReviewDto,
  AdminUpdateJobStatusDto,
  AdminUpdateOrgSettingsDto,
} from './dto/admin-operations.dto';

const DEFAULT_PAGE_SIZE = 25;
const PLATFORM_TENANT = 'platform';

type CandidateFlow = Prisma.SequentialInterviewGetPayload<{
  include: {
    candidate: {
      select: { id: true; email: true; targetRole: true };
    };
    job: { select: { id: true; title: true } };
    recruiterReview: true;
  };
}>;

type InterviewWithEvaluation = Interview & {
  evaluation: InterviewEvaluation | null;
};

/**
 * Cross-tenant platform operations. These read/write models intentionally do
 * not call recruiter-scoped controller methods; every query states its platform
 * scope explicitly so tenant isolation rules remain easy to audit.
 */
@Injectable()
export class AdminOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly orgMembers: OrgMembersService,
  ) {}

  async listCandidates(
    query: AdminCandidateQueryDto = {},
  ): Promise<AdminCandidateListResponseDto> {
    const page = this.page(query.page);
    const pageSize = this.pageSize(query.pageSize);
    const where = this.candidateWhere(query);
    const [total, flows] = await Promise.all([
      this.prisma.sequentialInterview.count({ where }),
      this.prisma.sequentialInterview.findMany({
        where,
        include: this.candidateInclude(),
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      rows: await this.shapeCandidateRows(flows),
      total,
      page,
      pageSize,
    };
  }

  async getCandidate(id: string): Promise<AdminCandidateDetailDto> {
    const flow = await this.prisma.sequentialInterview.findUnique({
      where: { id },
      include: this.candidateInclude(),
    });
    if (!flow) throw new NotFoundException('Candidate pipeline not found');
    const [row] = await this.shapeCandidateRows([flow]);
    return { ...row, targetRole: flow.candidate.targetRole };
  }

  async updateCandidateReview(
    id: string,
    actor: PlatformAdminActor,
    dto: AdminUpdateCandidateReviewDto,
  ): Promise<AdminCandidateDetailDto> {
    const flow = await this.prisma.sequentialInterview.findUnique({
      where: { id },
      select: { id: true, clerkOrgId: true },
    });
    if (!flow) throw new NotFoundException('Candidate pipeline not found');
    const clerkOrgId = flow.clerkOrgId ?? PLATFORM_TENANT;
    await retryOnUniqueConflict(() =>
      this.prisma.recruiterCandidateReview.upsert({
        where: { sequentialInterviewId: id },
        create: {
          sequentialInterviewId: id,
          clerkOrgId,
          updatedByUserId: adminReferenceId(actor),
          pipelineStatus: dto.pipelineStatus ?? CandidatePipelineStatus.NEW,
          note: dto.note ?? null,
        },
        update: {
          ...(dto.pipelineStatus ? { pipelineStatus: dto.pipelineStatus } : {}),
          ...(dto.note !== undefined ? { note: dto.note } : {}),
          updatedByUserId: adminReferenceId(actor),
        },
      }),
    );
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.candidate.review.update',
      targetType: 'SequentialInterview',
      targetId: id,
      metadata: {
        pipelineStatus: dto.pipelineStatus ?? null,
        hasNote: dto.note !== undefined ? Boolean(dto.note) : null,
      },
    });
    return this.getCandidate(id);
  }

  async listRecruiters(
    query: AdminRecruiterQueryDto = {},
  ): Promise<AdminRecruiterListResponseDto> {
    const page = this.page(query.page);
    const pageSize = this.pageSize(query.pageSize);
    const where: Prisma.UserWhereInput = {
      role: UserRole.RECRUITER,
      ...(query.search
        ? {
            OR: [
              { id: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.clerkOrgId
        ? { jobPostings: { some: { clerkOrgId: query.clerkOrgId } } }
        : {}),
    };
    const [total, recruiters] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          jobPostings: { select: { clerkOrgId: true } },
          _count: { select: { jobPostings: true } },
        },
      }),
    ]);
    return {
      rows: recruiters.map(
        (row): AdminRecruiterRowDto => ({
          userId: row.id,
          email: row.email,
          status: row.status,
          orgIds: [...new Set(row.jobPostings.map((job) => job.clerkOrgId))],
          jobPostingCount: row._count.jobPostings,
          createdAt: row.createdAt,
        }),
      ),
      total,
      page,
      pageSize,
    };
  }

  async updateOrgSettings(
    clerkOrgId: string,
    actor: PlatformAdminActor,
    dto: AdminUpdateOrgSettingsDto,
  ): Promise<AdminOrgSettingsResponseDto> {
    const suspending = dto.status === OrganizationAccountStatus.SUSPENDED;
    const settings = await this.prisma.recruiterOrgSettings.upsert({
      where: { clerkOrgId },
      create: {
        clerkOrgId,
        status: dto.status ?? OrganizationAccountStatus.ACTIVE,
        suspendedAt: suspending ? new Date() : null,
        suspensionReason: suspending ? (dto.suspensionReason ?? null) : null,
        suspendedByAdminId: suspending ? adminReferenceId(actor) : null,
        retentionDays: dto.retentionDays ?? 365,
        ...(dto.transcriptVisibility
          ? { transcriptVisibility: dto.transcriptVisibility }
          : {}),
        ...(dto.exportEnabled !== undefined
          ? { exportEnabled: dto.exportEnabled }
          : {}),
        ...(dto.requireScorecard !== undefined
          ? { requireScorecard: dto.requireScorecard }
          : {}),
        ...(dto.seatLimit !== undefined ? { seatLimit: dto.seatLimit } : {}),
        updatedByUserId: adminReferenceId(actor),
      },
      update: {
        ...(dto.status ? { status: dto.status } : {}),
        ...(dto.status
          ? {
              suspendedAt: suspending ? new Date() : null,
              suspensionReason: suspending
                ? (dto.suspensionReason?.trim() ?? null)
                : null,
              suspendedByAdminId: suspending ? adminReferenceId(actor) : null,
            }
          : {}),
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
        updatedByUserId: adminReferenceId(actor),
      },
    });
    const seatsUsed = await this.orgMembers.countForOrg(clerkOrgId);
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.org.settings.update',
      targetType: 'RecruiterOrgSettings',
      targetId: clerkOrgId,
      metadata: {
        status: settings.status,
        seatLimit: settings.seatLimit,
        retentionDays: settings.retentionDays,
      },
    });
    return this.toOrgSettings(settings, seatsUsed);
  }

  async updateJobStatus(
    jobId: string,
    actor: PlatformAdminActor,
    dto: AdminUpdateJobStatusDto,
  ): Promise<AdminJobStatusResponseDto> {
    const existing = await this.prisma.jobPosting.findUnique({
      where: { id: jobId },
    });
    if (!existing) throw new NotFoundException('Job posting not found');
    const locking = dto.adminLocked === true;
    const updated = await this.prisma.jobPosting.update({
      where: { id: jobId },
      data: {
        ...(dto.status ? { status: dto.status } : {}),
        ...(dto.adminLocked !== undefined
          ? {
              adminLocked: dto.adminLocked,
              adminLockReason: locking ? (dto.reason?.trim() ?? null) : null,
              adminLockedByAdminId: locking ? adminReferenceId(actor) : null,
              adminLockedAt: locking ? new Date() : null,
            }
          : {}),
      },
    });
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.job.status.update',
      targetType: 'JobPosting',
      targetId: jobId,
      metadata: {
        status: updated.status,
        adminLocked: updated.adminLocked,
        reason: dto.reason ?? null,
      },
    });
    return {
      id: updated.id,
      status: updated.status,
      adminLocked: updated.adminLocked,
      adminLockReason: updated.adminLockReason,
      visibility: updated.visibility,
      workMode: updated.workMode,
    };
  }

  private candidateInclude() {
    return {
      candidate: { select: { id: true, email: true, targetRole: true } },
      job: { select: { id: true, title: true } },
      recruiterReview: true,
    } satisfies Prisma.SequentialInterviewInclude;
  }

  private candidateWhere(
    query: AdminCandidateQueryDto,
  ): Prisma.SequentialInterviewWhereInput {
    const search = query.search?.trim();
    return {
      ...(query.clerkOrgId ? { clerkOrgId: query.clerkOrgId } : {}),
      ...(query.jobId ? { jobId: query.jobId } : {}),
      ...(query.pipelineStatus
        ? { recruiterReview: { pipelineStatus: query.pipelineStatus } }
        : {}),
      ...(search
        ? {
            OR: [
              { id: { contains: search, mode: 'insensitive' } },
              { candidateId: { contains: search, mode: 'insensitive' } },
              {
                candidate: {
                  email: { contains: search, mode: 'insensitive' },
                },
              },
              { job: { title: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
  }

  private async shapeCandidateRows(
    flows: CandidateFlow[],
  ): Promise<AdminCandidateRowDto[]> {
    const flowIds = flows.map((flow) => flow.id);
    const interviews = await this.prisma.interview.findMany({
      where: { sequentialInterviewId: { in: flowIds } },
      include: { evaluation: true },
    });
    const byFlow = new Map<string, InterviewWithEvaluation[]>();
    for (const interview of interviews) {
      if (!interview.sequentialInterviewId) continue;
      const list = byFlow.get(interview.sequentialInterviewId) ?? [];
      list.push(interview);
      byFlow.set(interview.sequentialInterviewId, list);
    }
    return flows.map((flow) => {
      const stages = (byFlow.get(flow.id) ?? [])
        .sort((a, b) => a.category.localeCompare(b.category))
        .map((interview) => ({
          category: interview.category,
          status: interview.status,
          score: interview.evaluation?.overallScore ?? null,
          interviewId: interview.id,
        }));
      const scores = stages
        .map((stage) => stage.score)
        .filter((score): score is number => score !== null);
      return {
        sequentialInterviewId: flow.id,
        candidateId: flow.candidateId,
        candidateEmail: flow.candidate.email,
        clerkOrgId: flow.clerkOrgId,
        jobId: flow.jobId,
        jobTitle: flow.job?.title ?? null,
        status: flow.status,
        overallScore:
          scores.length > 0
            ? Math.round(
                scores.reduce((sum, score) => sum + score, 0) / scores.length,
              )
            : null,
        pipelineStatus:
          flow.recruiterReview?.pipelineStatus ?? CandidatePipelineStatus.NEW,
        note: flow.recruiterReview?.note ?? null,
        stages,
        startedAt: flow.createdAt,
        completedAt: flow.completedAt,
      };
    });
  }

  private toOrgSettings(
    settings: RecruiterOrgSettings,
    seatsUsed: number,
  ): AdminOrgSettingsResponseDto {
    return {
      clerkOrgId: settings.clerkOrgId,
      status: settings.status,
      suspensionReason: settings.suspensionReason,
      retentionDays: settings.retentionDays,
      transcriptVisibility: settings.transcriptVisibility,
      exportEnabled: settings.exportEnabled,
      requireScorecard: settings.requireScorecard,
      seatLimit: settings.seatLimit,
      seatsUsed,
    };
  }

  private page(page?: number): number {
    return page && page > 0 ? page : 1;
  }

  private pageSize(pageSize?: number): number {
    return Math.min(Math.max(pageSize ?? DEFAULT_PAGE_SIZE, 1), 100);
  }
}
