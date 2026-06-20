import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { extname } from 'node:path';
import {
  ApplicationActivity,
  ApplicationAssignment,
  ApplicationAssignmentReview,
  ApplicationAssignmentSubmission,
  ApplicationSource,
  ApplicationStageDefinition,
  ApplicationStageKind,
  ApplicationStageStatus,
  ApplicationStatus,
  AssignmentReviewDecision,
  AssignmentSubmissionMode,
  AssignmentSubmissionStatus,
  InterviewCategory,
  JobApplication,
  MalwareScanStatus,
  NotificationType,
  Prisma,
  StageProgressionTrigger,
  StageUnlockMode,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { STORAGE_PROVIDER } from '../storage/storage.interface';
import type { IStorageProvider } from '../storage/storage.interface';
import {
  ApplicationActivityResponseDto,
  ApplicationAssignmentResponseDto,
  ApplicationDeadlineState,
  ApplicationListItemDto,
  ApplicationListResponseDto,
  ApplicationResponseDto,
  ApplicationStageDefinitionInputDto,
  ApplicationStageResponseDto,
  AssignmentReviewResponseDto,
  AssignmentSubmissionResponseDto,
  CandidateApplicationListQueryDto,
  CreateAssignmentDto,
  CreateStageNoteDto,
  CreateWorkflowVersionDto,
  DownloadAssignmentFileResponseDto,
  ExtendAssignmentDeadlineDto,
  ListApplicationsQueryDto,
  RecruiterCreateApplicationDto,
  ReviewAssignmentSubmissionDto,
  SubmitAssignmentDto,
  UpdateApplicationStatusDto,
  normalizeEmail,
} from './dto/application-workflow.dto';

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const DEFAULT_ALLOWED_EXTENSIONS = ['pdf', 'zip'];
const DEFAULT_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const DUE_SOON_MS = 48 * 60 * 60 * 1000;
const FINISHED_STAGE_STATUSES: readonly ApplicationStageStatus[] = [
  ApplicationStageStatus.COMPLETED,
  ApplicationStageStatus.PASSED,
  ApplicationStageStatus.SKIPPED,
];
const CLOSED_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  ApplicationStatus.WITHDRAWN,
  ApplicationStatus.REJECTED,
  ApplicationStatus.HIRED,
  ApplicationStatus.ARCHIVED,
];

const APPLICATION_INCLUDE = {
  job: {
    select: {
      id: true,
      title: true,
      companyName: true,
      location: true,
    },
  },
  stages: {
    orderBy: { order: Prisma.SortOrder.asc },
    include: {
      assignments: {
        orderBy: { createdAt: Prisma.SortOrder.asc },
        include: {
          submissions: { orderBy: { attempt: Prisma.SortOrder.asc } },
          reviews: { orderBy: { createdAt: Prisma.SortOrder.asc } },
          deadlineExtensions: { orderBy: { createdAt: Prisma.SortOrder.asc } },
        },
      },
    },
  },
  activities: {
    orderBy: { createdAt: Prisma.SortOrder.desc },
    take: 100,
  },
} as const;

type ApplicationWithDetails = Prisma.JobApplicationGetPayload<{
  include: typeof APPLICATION_INCLUDE;
}>;

type AssignmentWithDetails = ApplicationAssignment & {
  submissions: ApplicationAssignmentSubmission[];
  reviews: ApplicationAssignmentReview[];
  deadlineExtensions: { id: string }[];
};

interface CandidateSnapshot {
  email: string;
  targetRole: string | null;
  techStack: string[];
  experienceLevel: string | null;
  resumeUrl: string | null;
  cvTextExcerpt: string | null;
}

interface CreateApplicationInput {
  clerkOrgId: string;
  actorUserId: string;
  jobId: string;
  candidateEmail: string;
  candidateName?: string | null;
  source: ApplicationSource;
  sourceLabel?: string | null;
  candidateId?: string | null;
  idempotencyKey?: string;
}

interface StoredAssignmentTemplate {
  title: string;
  description: string;
  requirements?: string | null;
  deadlineOffsetDays?: number;
  submissionMode?: AssignmentSubmissionMode;
  allowedExtensions?: string[];
  maxFileSizeBytes?: number;
  revisionsAllowed?: boolean;
  maxRevisions?: number | null;
}

/**
 * Owns the ATS-style application workflow. This service deliberately keeps
 * application state separate from SequentialInterview state: recruiter
 * processes, assignment history, reviewer notes, and activity timelines need
 * stricter audit semantics than a one-off interview run.
 */
@Injectable()
export class ApplicationsService {
  private readonly logger = new Logger(ApplicationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
  ) {}

  async createWorkflowVersion(
    clerkOrgId: string,
    actorUserId: string,
    jobId: string,
    dto: CreateWorkflowVersionDto,
  ): Promise<ApplicationStageResponseDto[]> {
    const job = await this.prisma.jobPosting.findFirst({
      where: { id: jobId, clerkOrgId },
      select: { id: true },
    });
    if (!job) throw new NotFoundException('Job posting not found');

    const version = await this.prisma.$transaction(async (tx) => {
      const latest = await tx.applicationWorkflowVersion.aggregate({
        where: { jobId },
        _max: { version: true },
      });
      const nextVersion = (latest._max.version ?? 0) + 1;
      await tx.applicationWorkflowVersion.updateMany({
        where: { jobId, clerkOrgId, isActive: true },
        data: { isActive: false },
      });
      return tx.applicationWorkflowVersion.create({
        data: {
          clerkOrgId,
          jobId,
          version: nextVersion,
          isActive: true,
          createdByUserId: actorUserId,
          changeSummary: dto.changeSummary ?? null,
          stageDefinitions: {
            create: dto.stages.map((stage, index) =>
              this.toStageDefinitionCreate(clerkOrgId, jobId, stage, index),
            ),
          },
        },
        include: {
          stageDefinitions: { orderBy: { order: Prisma.SortOrder.asc } },
        },
      });
    });

    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'application.workflow.version.create',
      targetType: 'ApplicationWorkflowVersion',
      targetId: version.id,
      metadata: { jobId, version: version.version },
    });

    return version.stageDefinitions.map((definition) =>
      this.definitionToStageDto(definition),
    );
  }

  async getActiveWorkflowVersion(
    clerkOrgId: string,
    jobId: string,
  ): Promise<ApplicationStageResponseDto[]> {
    const job = await this.prisma.jobPosting.findFirst({
      where: { id: jobId, clerkOrgId },
      select: { id: true },
    });
    if (!job) throw new NotFoundException('Job posting not found');

    const workflow = await this.prisma.applicationWorkflowVersion.findFirst({
      where: { clerkOrgId, jobId, isActive: true },
      include: {
        stageDefinitions: { orderBy: { order: Prisma.SortOrder.asc } },
      },
    });
    return (
      workflow?.stageDefinitions.map((definition) =>
        this.definitionToStageDto(definition),
      ) ?? []
    );
  }

  async applyToJob(
    userId: string,
    jobId: string,
    idempotencyKey?: string,
  ): Promise<ApplicationResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        targetRole: true,
        techStack: true,
        experienceLevel: true,
        resumeUrl: true,
        cvText: true,
      },
    });
    if (!user) {
      throw new NotFoundException(
        'User profile not found. Complete onboarding before applying.',
      );
    }

    const job = await this.prisma.jobPosting.findFirst({
      where: { id: jobId },
      select: { id: true, clerkOrgId: true, status: true, expiresAt: true },
    });
    if (!job) throw new NotFoundException('Job posting not found');
    if (!this.isJobOpen(job.status, job.expiresAt)) {
      throw new ForbiddenException('This job posting is closed or expired');
    }

    return this.createApplication({
      clerkOrgId: job.clerkOrgId,
      actorUserId: userId,
      jobId,
      candidateEmail: user.email,
      candidateId: user.id,
      source: ApplicationSource.PUBLIC_JOB_PAGE,
      idempotencyKey,
    });
  }

  async createRecruiterApplication(
    clerkOrgId: string,
    actorUserId: string,
    dto: RecruiterCreateApplicationDto,
  ): Promise<ApplicationResponseDto> {
    return this.createApplication({
      clerkOrgId,
      actorUserId,
      jobId: dto.jobId,
      candidateEmail: dto.candidateEmail,
      candidateName: dto.candidateName ?? null,
      source: dto.source ?? ApplicationSource.RECRUITER_CREATED,
      sourceLabel: dto.sourceLabel ?? null,
      idempotencyKey: dto.idempotencyKey,
    });
  }

  async listRecruiterApplications(
    clerkOrgId: string,
    query: ListApplicationsQueryDto = {},
  ): Promise<ApplicationListResponseDto> {
    const page = query.page ?? 1;
    const pageSize = Math.min(
      query.pageSize ?? DEFAULT_PAGE_SIZE,
      MAX_PAGE_SIZE,
    );
    const where: Prisma.JobApplicationWhereInput = {
      clerkOrgId,
      ...(query.jobId ? { jobId: query.jobId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.source ? { source: query.source } : {}),
    };
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { candidateEmail: { contains: term, mode: 'insensitive' } },
        { candidateName: { contains: term, mode: 'insensitive' } },
        { sourceLabel: { contains: term, mode: 'insensitive' } },
        { job: { title: { contains: term, mode: 'insensitive' } } },
        { job: { companyName: { contains: term, mode: 'insensitive' } } },
        { job: { location: { contains: term, mode: 'insensitive' } } },
        { job: { description: { contains: term, mode: 'insensitive' } } },
        { job: { skills: { has: term } } },
      ];
    }

    const orderBy: Prisma.JobApplicationOrderByWithRelationInput = {
      [query.sortBy ?? 'updatedAt']: query.sortDirection ?? 'desc',
    };
    const [total, rows] = await Promise.all([
      this.prisma.jobApplication.count({ where }),
      this.prisma.jobApplication.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          job: {
            select: {
              id: true,
              title: true,
              companyName: true,
              location: true,
            },
          },
          stages: { orderBy: { order: Prisma.SortOrder.asc } },
        },
      }),
    ]);

    return {
      rows: rows.map((row): ApplicationListItemDto => {
        const currentStage =
          row.stages.find(
            (stage) => !FINISHED_STAGE_STATUSES.includes(stage.status),
          ) ?? row.stages[row.stages.length - 1];
        return {
          id: row.id,
          jobId: row.jobId,
          jobTitle: row.job.title,
          companyName: row.job.companyName,
          location: row.job.location,
          candidateEmail: row.candidateEmail,
          candidateName: row.candidateName,
          status: row.status,
          source: row.source,
          active: row.active,
          currentStageName: currentStage?.name ?? 'No stages',
          currentStageStatus:
            currentStage?.status ?? ApplicationStageStatus.LOCKED,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        };
      }),
      total,
      page,
      pageSize,
    };
  }

  async listCandidateApplications(
    userId: string,
    query: CandidateApplicationListQueryDto = {},
  ): Promise<ApplicationListResponseDto> {
    const where: Prisma.JobApplicationWhereInput = {
      candidateId: userId,
      ...(query.includeInactive ? {} : { active: true }),
    };
    const rows = await this.prisma.jobApplication.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            companyName: true,
            location: true,
          },
        },
        stages: { orderBy: { order: Prisma.SortOrder.asc } },
      },
    });
    return {
      rows: rows.map((row): ApplicationListItemDto => {
        const currentStage =
          row.stages.find(
            (stage) =>
              stage.status !== ApplicationStageStatus.COMPLETED &&
              stage.status !== ApplicationStageStatus.PASSED,
          ) ?? row.stages[row.stages.length - 1];
        return {
          id: row.id,
          jobId: row.jobId,
          jobTitle: row.job.title,
          companyName: row.job.companyName,
          location: row.job.location,
          candidateEmail: row.candidateEmail,
          candidateName: row.candidateName,
          status: row.status,
          source: row.source,
          active: row.active,
          currentStageName: currentStage?.name ?? 'No stages',
          currentStageStatus:
            currentStage?.status ?? ApplicationStageStatus.LOCKED,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        };
      }),
      total: rows.length,
      page: 1,
      pageSize: rows.length,
    };
  }

  async getRecruiterApplication(
    clerkOrgId: string,
    id: string,
  ): Promise<ApplicationResponseDto> {
    const application = await this.prisma.jobApplication.findFirst({
      where: { id, clerkOrgId },
      include: APPLICATION_INCLUDE,
    });
    if (!application) throw new NotFoundException('Application not found');
    return this.toApplicationResponse(application, 'recruiter');
  }

  async getCandidateApplication(
    userId: string,
    id: string,
  ): Promise<ApplicationResponseDto> {
    const application = await this.prisma.jobApplication.findFirst({
      where: { id, candidateId: userId },
      include: APPLICATION_INCLUDE,
    });
    if (!application) throw new NotFoundException('Application not found');
    return this.toApplicationResponse(application, 'candidate');
  }

  async withdrawCandidateApplication(
    userId: string,
    id: string,
  ): Promise<ApplicationResponseDto> {
    const existing = await this.prisma.jobApplication.findFirst({
      where: { id, candidateId: userId },
    });
    if (!existing) throw new NotFoundException('Application not found');
    if (existing.status === ApplicationStatus.WITHDRAWN) {
      return this.getCandidateApplication(userId, id);
    }
    if (!existing.active) {
      throw new ConflictException('This application is already closed');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.jobApplication.update({
        where: { id },
        data: {
          status: ApplicationStatus.WITHDRAWN,
          active: false,
          withdrawnAt: new Date(),
        },
      });
      await tx.applicationActivity.create({
        data: {
          applicationId: id,
          clerkOrgId: existing.clerkOrgId,
          actorUserId: userId,
          actorRole: 'candidate',
          type: 'application.withdraw',
          title: 'Candidate withdrew the application',
          visibleToCandidate: true,
        },
      });
    });

    return this.getCandidateApplication(userId, id);
  }

  async updateApplicationStatus(
    clerkOrgId: string,
    actorUserId: string,
    applicationId: string,
    dto: UpdateApplicationStatusDto,
  ): Promise<ApplicationResponseDto> {
    const application = await this.getApplicationRowOrThrow(
      clerkOrgId,
      applicationId,
    );
    return this.withIdempotency(
      clerkOrgId,
      `application.status:${application.id}:${actorUserId}`,
      dto.idempotencyKey,
      async () => {
        const now = new Date();
        await this.prisma.$transaction(async (tx) => {
          await tx.jobApplication.update({
            where: { id: application.id },
            data: {
              status: dto.status,
              active: !CLOSED_APPLICATION_STATUSES.includes(dto.status),
              completedAt:
                dto.status === ApplicationStatus.HIRED
                  ? now
                  : application.completedAt,
            },
          });
          await tx.applicationActivity.create({
            data: {
              applicationId: application.id,
              clerkOrgId,
              actorUserId,
              actorRole: 'recruiter',
              type: 'application.status.update',
              title: `Application moved to ${dto.status}`,
              body: dto.reason ?? null,
              visibleToCandidate: true,
              metadata: { status: dto.status },
            },
          });
        });
        void this.audit.record({
          clerkOrgId,
          actorUserId,
          action: 'application.status.update',
          targetType: 'JobApplication',
          targetId: application.id,
          metadata: { status: dto.status },
        });
        await this.notifyCandidate(application.candidateId, {
          title: 'Application status updated',
          body: `Your application status changed to ${dto.status}.`,
          link: `/applications/${application.id}`,
        });
        return this.getRecruiterApplication(clerkOrgId, application.id);
      },
    );
  }

  async createAssignment(
    clerkOrgId: string,
    actorUserId: string,
    applicationId: string,
    stageInstanceId: string,
    dto: CreateAssignmentDto,
  ): Promise<ApplicationAssignmentResponseDto> {
    const application = await this.getApplicationRowOrThrow(
      clerkOrgId,
      applicationId,
    );
    if (!application.active) {
      throw new ConflictException('Cannot assign work to a closed application');
    }
    const stage = await this.prisma.applicationStageInstance.findFirst({
      where: { id: stageInstanceId, applicationId, clerkOrgId },
    });
    if (!stage) throw new NotFoundException('Application stage not found');
    const deadlineAt = new Date(dto.deadlineAt);
    if (Number.isNaN(deadlineAt.getTime()) || deadlineAt <= new Date()) {
      throw new BadRequestException('Deadline must be in the future');
    }

    return this.withIdempotency(
      clerkOrgId,
      `assignment.create:${applicationId}:${stageInstanceId}:${actorUserId}`,
      dto.idempotencyKey,
      async () => {
        const assignment = await this.prisma.$transaction(async (tx) => {
          const created = await tx.applicationAssignment.create({
            data: {
              applicationId,
              stageInstanceId,
              clerkOrgId,
              title: dto.title.trim(),
              description: dto.description.trim(),
              requirements: dto.requirements?.trim() || null,
              deadlineAt,
              submissionMode: dto.submissionMode,
              allowedExtensions: this.normalizeExtensions(
                dto.allowedExtensions ?? DEFAULT_ALLOWED_EXTENSIONS,
              ),
              maxFileSizeBytes:
                dto.maxFileSizeBytes ?? DEFAULT_MAX_FILE_SIZE_BYTES,
              revisionsAllowed: dto.revisionsAllowed ?? false,
              maxRevisions: dto.maxRevisions ?? null,
              reviewerUserId: dto.reviewerUserId ?? stage.reviewerUserId,
              createdByUserId: actorUserId,
            },
            include: {
              submissions: true,
              reviews: true,
              deadlineExtensions: true,
            },
          });
          await tx.applicationStageInstance.update({
            where: { id: stageInstanceId },
            data: {
              status: ApplicationStageStatus.AVAILABLE,
              availableAt: stage.availableAt ?? new Date(),
            },
          });
          await tx.applicationActivity.create({
            data: {
              applicationId,
              clerkOrgId,
              actorUserId,
              actorRole: 'recruiter',
              type: 'assignment.create',
              title: `Assignment added: ${created.title}`,
              visibleToCandidate: true,
              metadata: { assignmentId: created.id, stageInstanceId },
            },
          });
          return created;
        });
        void this.audit.record({
          clerkOrgId,
          actorUserId,
          action: 'application.assignment.create',
          targetType: 'ApplicationAssignment',
          targetId: assignment.id,
          metadata: { applicationId, stageInstanceId },
        });
        await this.notifyCandidate(application.candidateId, {
          title: 'New assignment added',
          body: `${assignment.title} is now available for your application.`,
          link: `/applications/${applicationId}`,
        });
        return this.toAssignmentResponse(assignment);
      },
    );
  }

  async submitAssignment(
    userId: string,
    assignmentId: string,
    dto: SubmitAssignmentDto,
    file?: Express.Multer.File,
  ): Promise<AssignmentSubmissionResponseDto> {
    const assignment = await this.prisma.applicationAssignment.findFirst({
      where: { id: assignmentId, application: { candidateId: userId } },
      include: {
        application: true,
        submissions: { orderBy: { attempt: Prisma.SortOrder.asc } },
      },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    this.assertApplicationWritableByCandidate(assignment.application);
    this.assertAssignmentOpen(assignment);
    this.assertSubmissionAllowed(assignment, dto, file);

    return this.withIdempotency(
      assignment.clerkOrgId,
      `assignment.submit:${assignment.id}:${userId}`,
      dto.idempotencyKey,
      async () => {
        const nextAttempt = assignment.submissions.length + 1;
        if (assignment.submissions.length > 0 && !assignment.revisionsAllowed) {
          throw new ConflictException('Revisions are not allowed');
        }
        if (
          assignment.maxRevisions !== null &&
          assignment.submissions.length > assignment.maxRevisions
        ) {
          throw new ConflictException('Maximum revisions reached');
        }

        const stored = file
          ? await this.storeSubmissionFile(assignment, file)
          : null;
        const submission = await this.prisma.$transaction(async (tx) => {
          const row = await tx.applicationAssignmentSubmission.create({
            data: {
              assignmentId: assignment.id,
              applicationId: assignment.applicationId,
              stageInstanceId: assignment.stageInstanceId,
              clerkOrgId: assignment.clerkOrgId,
              candidateId: userId,
              candidateEmail: assignment.application.candidateEmail,
              attempt: nextAttempt,
              linkUrl: dto.linkUrl ?? null,
              fileStorageKey: stored?.storageKey ?? null,
              fileName: stored?.fileName ?? null,
              fileMimeType: stored?.fileMimeType ?? null,
              fileSizeBytes: stored?.fileSizeBytes ?? null,
              fileChecksum: stored?.checksum ?? null,
              malwareScanStatus: MalwareScanStatus.NOT_REQUIRED,
              status: AssignmentSubmissionStatus.SUBMITTED,
            },
          });
          await tx.applicationStageInstance.update({
            where: { id: assignment.stageInstanceId },
            data: {
              status: ApplicationStageStatus.SUBMITTED,
              submittedAt: new Date(),
            },
          });
          await tx.jobApplication.update({
            where: { id: assignment.applicationId },
            data: { status: ApplicationStatus.UNDER_REVIEW },
          });
          await tx.applicationActivity.create({
            data: {
              applicationId: assignment.applicationId,
              clerkOrgId: assignment.clerkOrgId,
              actorUserId: userId,
              actorRole: 'candidate',
              type: 'assignment.submit',
              title: `Assignment submitted: ${assignment.title}`,
              visibleToCandidate: true,
              metadata: { assignmentId: assignment.id, attempt: nextAttempt },
            },
          });
          return row;
        });
        return this.toSubmissionResponse(submission);
      },
    );
  }

  async reviewAssignmentSubmission(
    clerkOrgId: string,
    actorUserId: string,
    assignmentId: string,
    submissionId: string,
    dto: ReviewAssignmentSubmissionDto,
  ): Promise<AssignmentReviewResponseDto> {
    const assignment = await this.prisma.applicationAssignment.findFirst({
      where: { id: assignmentId, clerkOrgId },
      include: {
        application: true,
        stageInstance: true,
      },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    const submission =
      await this.prisma.applicationAssignmentSubmission.findFirst({
        where: { id: submissionId, assignmentId, clerkOrgId },
      });
    if (!submission) throw new NotFoundException('Submission not found');
    this.assertReviewerAllowed(actorUserId, assignment.reviewerUserId);

    return this.withIdempotency(
      clerkOrgId,
      `assignment.review:${assignmentId}:${submissionId}:${actorUserId}`,
      dto.idempotencyKey,
      async () => {
        const review = await this.prisma.$transaction(async (tx) => {
          const created = await tx.applicationAssignmentReview.create({
            data: {
              assignmentId,
              submissionId,
              applicationId: assignment.applicationId,
              stageInstanceId: assignment.stageInstanceId,
              clerkOrgId,
              reviewerUserId: actorUserId,
              decision: dto.decision,
              score: dto.score ?? null,
              structuredScorecard:
                dto.structuredScorecard !== undefined
                  ? (dto.structuredScorecard as Prisma.InputJsonValue)
                  : Prisma.JsonNull,
              internalNotes: dto.internalNotes ?? null,
              candidateFeedback: dto.candidateFeedback ?? null,
              candidateFeedbackVisible: dto.candidateFeedbackVisible ?? false,
            },
          });
          await tx.applicationAssignmentSubmission.update({
            where: { id: submissionId },
            data: {
              status: this.submissionStatusForDecision(dto.decision),
            },
          });
          await tx.applicationStageInstance.update({
            where: { id: assignment.stageInstanceId },
            data: {
              status: this.stageStatusForDecision(dto.decision),
              decidedAt: new Date(),
              completedAt:
                dto.decision === AssignmentReviewDecision.APPROVED
                  ? new Date()
                  : assignment.stageInstance.completedAt,
            },
          });
          if (
            dto.decision === AssignmentReviewDecision.APPROVED &&
            assignment.progressionTrigger ===
              StageProgressionTrigger.ON_APPROVAL
          ) {
            await this.unlockNextStage(
              tx,
              assignment.applicationId,
              assignment.stageInstance.order,
            );
          }
          await tx.applicationActivity.create({
            data: {
              applicationId: assignment.applicationId,
              clerkOrgId,
              actorUserId,
              actorRole: 'recruiter',
              type: 'assignment.review',
              title: `Assignment ${dto.decision.toLowerCase().replace('_', ' ')}`,
              body:
                dto.candidateFeedbackVisible && dto.candidateFeedback
                  ? dto.candidateFeedback
                  : null,
              visibleToCandidate: dto.candidateFeedbackVisible ?? false,
              metadata: { assignmentId, submissionId, decision: dto.decision },
            },
          });
          return created;
        });
        void this.audit.record({
          clerkOrgId,
          actorUserId,
          action: 'application.assignment.review',
          targetType: 'ApplicationAssignmentSubmission',
          targetId: submissionId,
          metadata: { assignmentId, decision: dto.decision },
        });
        if (dto.candidateFeedbackVisible) {
          await this.notifyCandidate(assignment.application.candidateId, {
            title: 'Assignment review updated',
            body: dto.candidateFeedback ?? 'Your assignment has been reviewed.',
            link: `/applications/${assignment.applicationId}`,
          });
        }
        return this.toReviewResponse(review, 'recruiter');
      },
    );
  }

  async extendAssignmentDeadline(
    clerkOrgId: string,
    actorUserId: string,
    assignmentId: string,
    dto: ExtendAssignmentDeadlineDto,
  ): Promise<ApplicationAssignmentResponseDto> {
    const assignment = await this.prisma.applicationAssignment.findFirst({
      where: { id: assignmentId, clerkOrgId },
      include: {
        submissions: true,
        reviews: true,
        deadlineExtensions: true,
        application: true,
      },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    const newDeadlineAt = new Date(dto.newDeadlineAt);
    if (
      Number.isNaN(newDeadlineAt.getTime()) ||
      newDeadlineAt <= assignment.deadlineAt
    ) {
      throw new BadRequestException(
        'New deadline must be later than current deadline',
      );
    }

    return this.withIdempotency(
      clerkOrgId,
      `assignment.deadline.extend:${assignmentId}:${actorUserId}`,
      dto.idempotencyKey,
      async () => {
        const updated = await this.prisma.$transaction(async (tx) => {
          await tx.applicationDeadlineExtension.create({
            data: {
              assignmentId,
              clerkOrgId,
              oldDeadlineAt: assignment.deadlineAt,
              newDeadlineAt,
              reason: dto.reason,
              extendedByUserId: actorUserId,
            },
          });
          const row = await tx.applicationAssignment.update({
            where: { id: assignmentId },
            data: { deadlineAt: newDeadlineAt },
            include: {
              submissions: true,
              reviews: true,
              deadlineExtensions: true,
            },
          });
          await tx.applicationActivity.create({
            data: {
              applicationId: assignment.applicationId,
              clerkOrgId,
              actorUserId,
              actorRole: 'recruiter',
              type: 'assignment.deadline.extend',
              title: `Deadline extended: ${assignment.title}`,
              body: dto.reason,
              visibleToCandidate: true,
              metadata: {
                assignmentId,
                oldDeadlineAt: assignment.deadlineAt.toISOString(),
                newDeadlineAt: newDeadlineAt.toISOString(),
              },
            },
          });
          return row;
        });
        void this.audit.record({
          clerkOrgId,
          actorUserId,
          action: 'application.assignment.deadline.extend',
          targetType: 'ApplicationAssignment',
          targetId: assignmentId,
          metadata: { newDeadlineAt: newDeadlineAt.toISOString() },
        });
        await this.notifyCandidate(assignment.application.candidateId, {
          title: 'Assignment deadline extended',
          body: `${assignment.title} is now due ${newDeadlineAt.toISOString()}.`,
          link: `/applications/${assignment.applicationId}`,
        });
        return this.toAssignmentResponse(updated);
      },
    );
  }

  async createStageNote(
    clerkOrgId: string,
    actorUserId: string,
    applicationId: string,
    stageInstanceId: string,
    dto: CreateStageNoteDto,
  ): Promise<ApplicationResponseDto> {
    await this.getApplicationRowOrThrow(clerkOrgId, applicationId);
    const stage = await this.prisma.applicationStageInstance.findFirst({
      where: { id: stageInstanceId, applicationId, clerkOrgId },
    });
    if (!stage) throw new NotFoundException('Application stage not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.applicationStageNote.create({
        data: {
          applicationId,
          stageInstanceId,
          clerkOrgId,
          body: dto.body,
          structuredScorecard:
            dto.structuredScorecard !== undefined
              ? (dto.structuredScorecard as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          internalOnly: true,
          createdByUserId: actorUserId,
        },
      });
      await tx.applicationActivity.create({
        data: {
          applicationId,
          clerkOrgId,
          actorUserId,
          actorRole: 'recruiter',
          type: 'stage.note.create',
          title: `Internal note added to ${stage.name}`,
          visibleToCandidate: false,
          metadata: { stageInstanceId },
        },
      });
    });
    return this.getRecruiterApplication(clerkOrgId, applicationId);
  }

  async getSubmissionFileUrl(
    clerkOrgId: string,
    submissionId: string,
  ): Promise<DownloadAssignmentFileResponseDto> {
    const submission =
      await this.prisma.applicationAssignmentSubmission.findFirst({
        where: { id: submissionId, clerkOrgId },
        select: { fileStorageKey: true },
      });
    if (!submission?.fileStorageKey) {
      throw new NotFoundException('Submission file not found');
    }
    return { url: await this.storage.getFileUrl(submission.fileStorageKey) };
  }

  private async createApplication(
    input: CreateApplicationInput,
  ): Promise<ApplicationResponseDto> {
    const email = normalizeEmail(input.candidateEmail);
    const job = await this.prisma.jobPosting.findFirst({
      where: { id: input.jobId, clerkOrgId: input.clerkOrgId },
      select: {
        id: true,
        clerkOrgId: true,
        status: true,
        expiresAt: true,
      },
    });
    if (!job) throw new NotFoundException('Job posting not found');
    if (!this.isJobOpen(job.status, job.expiresAt)) {
      throw new ForbiddenException('This job posting is closed or expired');
    }

    return this.withIdempotency(
      input.clerkOrgId,
      `application.create:${input.actorUserId}:${input.jobId}:${email}`,
      input.idempotencyKey,
      async () => {
        const existing = await this.prisma.jobApplication.findFirst({
          where: { jobId: input.jobId, candidateEmail: email, active: true },
        });
        if (existing) {
          throw new ConflictException(
            'An active application already exists for this candidate and job',
          );
        }

        const workflow = await this.ensureActiveWorkflow(
          input.clerkOrgId,
          input.actorUserId,
          input.jobId,
        );
        const candidate = await this.resolveCandidate(input.candidateId, email);
        const snapshot = candidate
          ? this.buildCandidateSnapshot(candidate)
          : null;
        const application = await this.prisma.$transaction(async (tx) => {
          const created = await tx.jobApplication.create({
            data: {
              clerkOrgId: input.clerkOrgId,
              jobId: input.jobId,
              workflowVersionId: workflow.id,
              candidateId: candidate?.id ?? input.candidateId ?? null,
              candidateEmail: email,
              candidateName: input.candidateName ?? null,
              source: input.source,
              sourceLabel: input.sourceLabel ?? null,
              status: ApplicationStatus.APPLIED,
              active: true,
              candidateProfileSnapshot:
                snapshot !== null
                  ? (snapshot as unknown as Prisma.InputJsonObject)
                  : Prisma.JsonNull,
              createdByUserId: input.actorUserId,
            },
          });
          for (
            let index = 0;
            index < workflow.stageDefinitions.length;
            index++
          ) {
            const definition = workflow.stageDefinitions[index];
            const stageInstance = await tx.applicationStageInstance.create({
              data: this.toStageInstanceCreate(
                input.clerkOrgId,
                created.id,
                definition,
                index,
              ),
            });
            const assignmentTemplate = this.readAssignmentTemplate(
              definition.assignmentTemplate,
            );
            if (assignmentTemplate) {
              await tx.applicationAssignment.create({
                data: {
                  applicationId: created.id,
                  stageInstanceId: stageInstance.id,
                  clerkOrgId: input.clerkOrgId,
                  title: assignmentTemplate.title,
                  description: assignmentTemplate.description,
                  requirements: assignmentTemplate.requirements ?? null,
                  deadlineAt: this.deadlineFromOffset(
                    assignmentTemplate.deadlineOffsetDays ?? 7,
                  ),
                  submissionMode:
                    assignmentTemplate.submissionMode ??
                    AssignmentSubmissionMode.FILE_OR_LINK,
                  allowedExtensions: this.normalizeExtensions(
                    assignmentTemplate.allowedExtensions ??
                      DEFAULT_ALLOWED_EXTENSIONS,
                  ),
                  maxFileSizeBytes:
                    assignmentTemplate.maxFileSizeBytes ??
                    DEFAULT_MAX_FILE_SIZE_BYTES,
                  revisionsAllowed:
                    assignmentTemplate.revisionsAllowed ?? false,
                  maxRevisions: assignmentTemplate.maxRevisions ?? null,
                  progressionTrigger:
                    definition.progressionTrigger ??
                    StageProgressionTrigger.ON_APPROVAL,
                  reviewerUserId: definition.reviewerUserId,
                  createdByUserId: input.actorUserId,
                },
              });
            }
          }
          await tx.applicationActivity.create({
            data: {
              applicationId: created.id,
              clerkOrgId: input.clerkOrgId,
              actorUserId: input.actorUserId,
              actorRole:
                input.source === ApplicationSource.PUBLIC_JOB_PAGE
                  ? 'candidate'
                  : 'recruiter',
              type: 'application.create',
              title: 'Application created',
              visibleToCandidate: true,
              metadata: { source: input.source },
            },
          });
          return created;
        });
        void this.audit.record({
          clerkOrgId: input.clerkOrgId,
          actorUserId: input.actorUserId,
          action: 'application.create',
          targetType: 'JobApplication',
          targetId: application.id,
          metadata: { jobId: input.jobId, source: input.source },
        });
        if (
          input.source === ApplicationSource.PUBLIC_JOB_PAGE &&
          (candidate?.id ?? input.candidateId)
        ) {
          return this.getCandidateApplication(
            candidate?.id ?? input.candidateId!,
            application.id,
          );
        }
        return this.getRecruiterApplication(input.clerkOrgId, application.id);
      },
    );
  }

  private async ensureActiveWorkflow(
    clerkOrgId: string,
    actorUserId: string,
    jobId: string,
  ) {
    const existing = await this.prisma.applicationWorkflowVersion.findFirst({
      where: { clerkOrgId, jobId, isActive: true },
      include: {
        stageDefinitions: { orderBy: { order: Prisma.SortOrder.asc } },
      },
    });
    if (existing) return existing;

    const job = await this.prisma.jobPosting.findFirst({
      where: { id: jobId, clerkOrgId },
      select: { stages: true },
    });
    if (!job) throw new NotFoundException('Job posting not found');
    const stages =
      job.stages.length > 0
        ? job.stages.map((stage) =>
            this.stageDefinitionFromInterviewCategory(stage),
          )
        : [
            {
              kind: ApplicationStageKind.TECHNICAL_INTERVIEW,
              name: 'Technical Interview',
            },
          ];

    return this.prisma.applicationWorkflowVersion.create({
      data: {
        clerkOrgId,
        jobId,
        version: 1,
        isActive: true,
        createdByUserId: actorUserId,
        changeSummary: 'Generated from job interview stages',
        stageDefinitions: {
          create: stages.map((stage, index) => ({
            clerkOrgId,
            jobId,
            order: index + 1,
            kind: stage.kind,
            name: stage.name,
            unlockMode:
              index === 0
                ? StageUnlockMode.AVAILABLE_FROM_START
                : StageUnlockMode.AUTOMATIC,
            progressionTrigger: StageProgressionTrigger.ON_COMPLETION,
          })),
        },
      },
      include: {
        stageDefinitions: { orderBy: { order: Prisma.SortOrder.asc } },
      },
    });
  }

  private toStageDefinitionCreate(
    clerkOrgId: string,
    jobId: string,
    stage: ApplicationStageDefinitionInputDto,
    index: number,
  ): Prisma.ApplicationStageDefinitionCreateWithoutWorkflowVersionInput {
    return {
      clerkOrgId,
      job: { connect: { id: jobId } },
      order: index + 1,
      kind: stage.kind,
      name: stage.name.trim(),
      description: stage.description?.trim() || null,
      unlockMode: stage.unlockMode ?? StageUnlockMode.AUTOMATIC,
      progressionTrigger:
        stage.progressionTrigger ?? StageProgressionTrigger.ON_COMPLETION,
      reviewerUserId: stage.reviewerUserId ?? null,
      assignmentTemplate:
        stage.assignmentTemplate !== undefined &&
        stage.assignmentTemplate !== null
          ? (stage.assignmentTemplate as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      scorecardTemplate:
        stage.scorecardTemplate !== undefined &&
        stage.scorecardTemplate !== null
          ? (stage.scorecardTemplate as Prisma.InputJsonValue)
          : Prisma.JsonNull,
    };
  }

  private toStageInstanceCreate(
    clerkOrgId: string,
    applicationId: string,
    definition: ApplicationStageDefinition,
    index: number,
  ): Prisma.ApplicationStageInstanceUncheckedCreateInput {
    const initiallyAvailable =
      index === 0 ||
      definition.unlockMode === StageUnlockMode.AVAILABLE_FROM_START;
    return {
      applicationId,
      clerkOrgId,
      stageDefinitionId: definition.id,
      order: definition.order,
      kind: definition.kind,
      name: definition.name,
      description: definition.description,
      status: initiallyAvailable
        ? ApplicationStageStatus.AVAILABLE
        : ApplicationStageStatus.LOCKED,
      unlockMode: definition.unlockMode,
      progressionTrigger: definition.progressionTrigger,
      reviewerUserId: definition.reviewerUserId,
      scorecardTemplate:
        definition.scorecardTemplate === null
          ? Prisma.JsonNull
          : definition.scorecardTemplate,
      availableAt: initiallyAvailable ? new Date() : null,
    };
  }

  private readAssignmentTemplate(
    value: Prisma.JsonValue | null,
  ): StoredAssignmentTemplate | null {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return null;
    }
    const record = value as Record<string, unknown>;
    if (
      typeof record.title !== 'string' ||
      typeof record.description !== 'string'
    ) {
      return null;
    }
    return {
      title: record.title,
      description: record.description,
      requirements:
        typeof record.requirements === 'string' ? record.requirements : null,
      deadlineOffsetDays:
        typeof record.deadlineOffsetDays === 'number'
          ? Math.max(1, Math.min(90, Math.round(record.deadlineOffsetDays)))
          : undefined,
      submissionMode: this.isSubmissionMode(record.submissionMode)
        ? record.submissionMode
        : undefined,
      allowedExtensions: Array.isArray(record.allowedExtensions)
        ? record.allowedExtensions.filter(
            (item): item is string => typeof item === 'string',
          )
        : undefined,
      maxFileSizeBytes:
        typeof record.maxFileSizeBytes === 'number'
          ? Math.max(1, Math.round(record.maxFileSizeBytes))
          : undefined,
      revisionsAllowed:
        typeof record.revisionsAllowed === 'boolean'
          ? record.revisionsAllowed
          : undefined,
      maxRevisions:
        typeof record.maxRevisions === 'number'
          ? Math.max(1, Math.round(record.maxRevisions))
          : null,
    };
  }

  private isSubmissionMode(value: unknown): value is AssignmentSubmissionMode {
    return (
      value === AssignmentSubmissionMode.FILE_ONLY ||
      value === AssignmentSubmissionMode.LINK_ONLY ||
      value === AssignmentSubmissionMode.FILE_OR_LINK
    );
  }

  private deadlineFromOffset(days: number): Date {
    const deadline = new Date();
    deadline.setUTCDate(deadline.getUTCDate() + days);
    deadline.setUTCHours(23, 59, 59, 999);
    return deadline;
  }

  private stageDefinitionFromInterviewCategory(stage: InterviewCategory): {
    kind: ApplicationStageKind;
    name: string;
  } {
    switch (stage) {
      case InterviewCategory.HR:
        return {
          kind: ApplicationStageKind.HR_INTERVIEW,
          name: 'HR Interview',
        };
      case InterviewCategory.TECHNICAL:
        return {
          kind: ApplicationStageKind.TECHNICAL_INTERVIEW,
          name: 'Technical Interview',
        };
      case InterviewCategory.LIVE_CODING:
        return {
          kind: ApplicationStageKind.CODING_CHALLENGE,
          name: 'Coding Challenge',
        };
      case InterviewCategory.AI_USAGE:
        return {
          kind: ApplicationStageKind.CUSTOM,
          name: 'AI Usage Assessment',
        };
      case InterviewCategory.ENGLISH_PROFICIENCY:
        return {
          kind: ApplicationStageKind.CUSTOM,
          name: 'English Proficiency Assessment',
        };
      default:
        return { kind: ApplicationStageKind.CUSTOM, name: 'Custom Stage' };
    }
  }

  private async resolveCandidate(
    candidateId: string | null | undefined,
    email: string,
  ) {
    if (candidateId) {
      return this.prisma.user.findUnique({
        where: { id: candidateId },
        select: this.candidateSnapshotSelect(),
      });
    }
    return this.prisma.user.findUnique({
      where: { email },
      select: this.candidateSnapshotSelect(),
    });
  }

  private candidateSnapshotSelect() {
    return {
      id: true,
      email: true,
      targetRole: true,
      techStack: true,
      experienceLevel: true,
      resumeUrl: true,
      cvText: true,
    } satisfies Prisma.UserSelect;
  }

  private buildCandidateSnapshot(candidate: {
    email: string;
    targetRole: string | null;
    techStack: string[];
    experienceLevel: string | null;
    resumeUrl: string | null;
    cvText: string | null;
  }): CandidateSnapshot {
    return {
      email: candidate.email,
      targetRole: candidate.targetRole,
      techStack: candidate.techStack,
      experienceLevel: candidate.experienceLevel,
      resumeUrl: candidate.resumeUrl,
      cvTextExcerpt: candidate.cvText ? candidate.cvText.slice(0, 2000) : null,
    };
  }

  private async withIdempotency<T>(
    clerkOrgId: string,
    scope: string,
    key: string | undefined,
    operation: () => Promise<T>,
  ): Promise<T> {
    if (!key) return operation();
    const existing = await this.prisma.applicationIdempotencyKey.findUnique({
      where: { clerkOrgId_scope_key: { clerkOrgId, scope, key } },
    });
    if (existing?.targetType === 'JobApplication' && existing.targetId) {
      return this.getRecruiterApplication(
        clerkOrgId,
        existing.targetId,
      ) as Promise<T>;
    }
    const result = await operation();
    await this.prisma.applicationIdempotencyKey
      .create({
        data: {
          clerkOrgId,
          scope,
          key,
          targetType: this.idempotentTargetType(result),
          targetId: this.idempotentTargetId(result),
          response: Prisma.JsonNull,
        },
      })
      .catch((error: unknown) => {
        this.logger.warn(
          `Idempotency write failed for ${scope}/${key}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      });
    return result;
  }

  private idempotentTargetType(result: unknown): string | null {
    if (this.hasApplicationShape(result)) return 'JobApplication';
    return null;
  }

  private idempotentTargetId(result: unknown): string | null {
    if (this.hasApplicationShape(result)) return result.id;
    return null;
  }

  private hasId(value: unknown): value is { id: string } {
    return (
      typeof value === 'object' &&
      value !== null &&
      'id' in value &&
      typeof (value as { id?: unknown }).id === 'string'
    );
  }

  private hasApplicationShape(
    value: unknown,
  ): value is { id: string; jobId: string; workflowVersionId: string } {
    return (
      this.hasId(value) &&
      'jobId' in value &&
      'workflowVersionId' in value &&
      typeof (value as { jobId?: unknown }).jobId === 'string' &&
      typeof (value as { workflowVersionId?: unknown }).workflowVersionId ===
        'string'
    );
  }

  private getApplicationRowOrThrow(
    clerkOrgId: string,
    applicationId: string,
  ): Promise<JobApplication> {
    return this.prisma.jobApplication
      .findFirst({ where: { id: applicationId, clerkOrgId } })
      .then((row) => {
        if (!row) throw new NotFoundException('Application not found');
        return row;
      });
  }

  private assertApplicationWritableByCandidate(
    application: JobApplication,
  ): void {
    if (
      !application.active ||
      application.status === ApplicationStatus.WITHDRAWN
    ) {
      throw new ConflictException('This application is closed');
    }
    if (CLOSED_APPLICATION_STATUSES.includes(application.status)) {
      throw new ConflictException('This application can no longer be updated');
    }
  }

  private assertAssignmentOpen(assignment: ApplicationAssignment): void {
    if (assignment.deadlineAt <= new Date()) {
      throw new ConflictException('The submission deadline has passed');
    }
  }

  private assertSubmissionAllowed(
    assignment: ApplicationAssignment,
    dto: SubmitAssignmentDto,
    file?: Express.Multer.File,
  ): void {
    const hasLink = Boolean(dto.linkUrl);
    const hasFile = Boolean(file);
    if (
      assignment.submissionMode === AssignmentSubmissionMode.FILE_ONLY &&
      !hasFile
    ) {
      throw new BadRequestException('A file is required for this assignment');
    }
    if (
      assignment.submissionMode === AssignmentSubmissionMode.LINK_ONLY &&
      !hasLink
    ) {
      throw new BadRequestException('A link is required for this assignment');
    }
    if (
      assignment.submissionMode === AssignmentSubmissionMode.FILE_OR_LINK &&
      !hasFile &&
      !hasLink
    ) {
      throw new BadRequestException('Provide a file or a link');
    }
    if (file) this.validateSubmissionFile(assignment, file);
  }

  private validateSubmissionFile(
    assignment: ApplicationAssignment,
    file: Express.Multer.File,
  ): void {
    if (file.size > assignment.maxFileSizeBytes) {
      throw new BadRequestException('File exceeds the assignment size limit');
    }
    const extension = extname(file.originalname).replace('.', '').toLowerCase();
    if (!assignment.allowedExtensions.includes(extension)) {
      throw new BadRequestException(
        `File type .${extension || 'unknown'} is not allowed`,
      );
    }
    if (!file.mimetype || file.mimetype === 'application/octet-stream') {
      throw new BadRequestException('File MIME type could not be verified');
    }
  }

  private async storeSubmissionFile(
    assignment: ApplicationAssignment,
    file: Express.Multer.File,
  ): Promise<{
    storageKey: string;
    fileName: string;
    fileMimeType: string;
    fileSizeBytes: number;
    checksum: string;
  }> {
    this.validateSubmissionFile(assignment, file);
    const storageKey = await this.storage.uploadFile(file);
    return {
      storageKey,
      fileName: file.originalname,
      fileMimeType: file.mimetype,
      fileSizeBytes: file.size,
      checksum: createHash('sha256').update(file.buffer).digest('hex'),
    };
  }

  private assertReviewerAllowed(
    actorUserId: string,
    reviewerUserId: string | null,
  ): void {
    if (reviewerUserId && reviewerUserId !== actorUserId) {
      throw new ForbiddenException(
        'This review is assigned to another reviewer',
      );
    }
  }

  private async unlockNextStage(
    tx: Prisma.TransactionClient,
    applicationId: string,
    currentOrder: number,
  ): Promise<void> {
    const next = await tx.applicationStageInstance.findFirst({
      where: {
        applicationId,
        order: { gt: currentOrder },
        status: ApplicationStageStatus.LOCKED,
      },
      orderBy: { order: Prisma.SortOrder.asc },
    });
    if (!next) return;
    await tx.applicationStageInstance.update({
      where: { id: next.id },
      data: {
        status: ApplicationStageStatus.AVAILABLE,
        availableAt: new Date(),
      },
    });
  }

  private submissionStatusForDecision(
    decision: AssignmentReviewDecision,
  ): AssignmentSubmissionStatus {
    switch (decision) {
      case AssignmentReviewDecision.APPROVED:
        return AssignmentSubmissionStatus.APPROVED;
      case AssignmentReviewDecision.REJECTED:
        return AssignmentSubmissionStatus.REJECTED;
      case AssignmentReviewDecision.REVISION_REQUESTED:
        return AssignmentSubmissionStatus.REVISION_REQUESTED;
    }
  }

  private stageStatusForDecision(
    decision: AssignmentReviewDecision,
  ): ApplicationStageStatus {
    switch (decision) {
      case AssignmentReviewDecision.APPROVED:
        return ApplicationStageStatus.PASSED;
      case AssignmentReviewDecision.REJECTED:
        return ApplicationStageStatus.FAILED;
      case AssignmentReviewDecision.REVISION_REQUESTED:
        return ApplicationStageStatus.AVAILABLE;
    }
  }

  private normalizeExtensions(input: string[]): string[] {
    const normalized = input
      .map((value) => value.trim().replace(/^\./, '').toLowerCase())
      .filter((value) => value.length > 0);
    return Array.from(new Set(normalized));
  }

  private isJobOpen(status: string, expiresAt: Date | null): boolean {
    return (
      status === 'ACTIVE' && (expiresAt === null || expiresAt > new Date())
    );
  }

  private async notifyCandidate(
    candidateId: string | null,
    input: { title: string; body: string; link: string },
  ): Promise<void> {
    if (!candidateId) return;
    await this.notifications.notify({
      userId: candidateId,
      type: NotificationType.GENERIC,
      title: input.title,
      body: input.body,
      link: input.link,
    });
  }

  private toApplicationResponse(
    row: ApplicationWithDetails,
    viewer: 'candidate' | 'recruiter',
  ): ApplicationResponseDto {
    return {
      id: row.id,
      jobId: row.jobId,
      workflowVersionId: row.workflowVersionId,
      candidateId: row.candidateId,
      candidateEmail: row.candidateEmail,
      candidateName: row.candidateName,
      source: row.source,
      sourceLabel: row.sourceLabel,
      status: row.status,
      active: row.active,
      candidateProfileSnapshot: this.jsonToRecord(row.candidateProfileSnapshot),
      withdrawnAt: row.withdrawnAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      stages: row.stages.map(
        (stage): ApplicationStageResponseDto => ({
          id: stage.id,
          order: stage.order,
          kind: stage.kind,
          name: stage.name,
          description: stage.description,
          status: stage.status,
          unlockMode: stage.unlockMode,
          progressionTrigger: stage.progressionTrigger,
          reviewerUserId: viewer === 'recruiter' ? stage.reviewerUserId : null,
          availableAt: stage.availableAt,
          startedAt: stage.startedAt,
          submittedAt: stage.submittedAt,
          completedAt: stage.completedAt,
          assignments: stage.assignments.map((assignment) =>
            this.toAssignmentResponse(assignment, viewer),
          ),
        }),
      ),
      activities: row.activities
        .filter(
          (activity) => viewer === 'recruiter' || activity.visibleToCandidate,
        )
        .map((activity) => this.toActivityResponse(activity)),
    };
  }

  private toAssignmentResponse(
    assignment: AssignmentWithDetails,
    viewer: 'candidate' | 'recruiter' = 'recruiter',
  ): ApplicationAssignmentResponseDto {
    return {
      id: assignment.id,
      stageInstanceId: assignment.stageInstanceId,
      title: assignment.title,
      description: assignment.description,
      requirements: assignment.requirements,
      deadlineAt: assignment.deadlineAt,
      deadlineState: this.computeDeadlineState(assignment),
      submissionMode: assignment.submissionMode,
      allowedExtensions: assignment.allowedExtensions,
      maxFileSizeBytes: assignment.maxFileSizeBytes,
      revisionsAllowed: assignment.revisionsAllowed,
      maxRevisions: assignment.maxRevisions,
      reviewerUserId: viewer === 'recruiter' ? assignment.reviewerUserId : null,
      submissions: assignment.submissions.map((submission) =>
        this.toSubmissionResponse(submission),
      ),
      reviews: assignment.reviews
        .map((review) => this.toReviewResponse(review, viewer))
        .filter(
          (review) => viewer === 'recruiter' || review.candidateFeedbackVisible,
        ),
    };
  }

  private toSubmissionResponse(
    submission: ApplicationAssignmentSubmission,
  ): AssignmentSubmissionResponseDto {
    return {
      id: submission.id,
      assignmentId: submission.assignmentId,
      attempt: submission.attempt,
      linkUrl: submission.linkUrl,
      fileName: submission.fileName,
      fileMimeType: submission.fileMimeType,
      fileSizeBytes: submission.fileSizeBytes,
      malwareScanStatus: submission.malwareScanStatus,
      status: submission.status,
      submittedAt: submission.submittedAt,
    };
  }

  private toReviewResponse(
    review: ApplicationAssignmentReview,
    viewer: 'candidate' | 'recruiter',
  ): AssignmentReviewResponseDto {
    return {
      id: review.id,
      submissionId: review.submissionId,
      reviewerUserId: viewer === 'recruiter' ? review.reviewerUserId : '',
      decision: review.decision,
      score: viewer === 'recruiter' ? review.score : null,
      structuredScorecard:
        viewer === 'recruiter'
          ? this.jsonToRecord(review.structuredScorecard)
          : null,
      candidateFeedback:
        viewer === 'recruiter' || review.candidateFeedbackVisible
          ? review.candidateFeedback
          : null,
      candidateFeedbackVisible: review.candidateFeedbackVisible,
      createdAt: review.createdAt,
    };
  }

  private toActivityResponse(
    activity: ApplicationActivity,
  ): ApplicationActivityResponseDto {
    return {
      id: activity.id,
      type: activity.type,
      title: activity.title,
      body: activity.body,
      metadata: this.jsonToRecord(activity.metadata),
      visibleToCandidate: activity.visibleToCandidate,
      createdAt: activity.createdAt,
    };
  }

  private definitionToStageDto(
    definition: ApplicationStageDefinition,
  ): ApplicationStageResponseDto {
    return {
      id: definition.id,
      order: definition.order,
      kind: definition.kind,
      name: definition.name,
      description: definition.description,
      status: ApplicationStageStatus.LOCKED,
      unlockMode: definition.unlockMode,
      progressionTrigger: definition.progressionTrigger,
      reviewerUserId: definition.reviewerUserId,
      availableAt: null,
      startedAt: null,
      submittedAt: null,
      completedAt: null,
      assignments: [],
      assignmentTemplate: this.jsonToRecord(
        definition.assignmentTemplate,
      ) as ApplicationStageResponseDto['assignmentTemplate'],
      scorecardTemplate: this.jsonToRecord(definition.scorecardTemplate),
    };
  }

  private computeDeadlineState(
    assignment: AssignmentWithDetails,
  ): ApplicationDeadlineState {
    if (assignment.submissions.length > 0) return 'SUBMITTED';
    const now = Date.now();
    const deadline = assignment.deadlineAt.getTime();
    if (deadline < now) return 'OVERDUE';
    if (assignment.deadlineExtensions.length > 0) return 'EXTENDED';
    if (deadline - now <= DUE_SOON_MS) return 'DUE_SOON';
    return 'OPEN';
  }

  private jsonToRecord(
    value: Prisma.JsonValue | null,
  ): Record<string, unknown> | null {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return null;
    }
    return value as Record<string, unknown>;
  }
}
