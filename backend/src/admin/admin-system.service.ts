import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EvaluationStatus } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { EvaluationQueueService } from '../interviews/evaluation-queue.service';
import { InterviewsService } from '../interviews/interviews.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  adminAuditActor,
  adminReferenceId,
  type PlatformAdminActor,
} from './admin-actor';
import {
  FailedEvaluationDto,
  RequeueResultDto,
  SystemHealthDto,
} from './dto/admin-system.dto';

/** Tenant key used for platform-operator audit entries. */
const PLATFORM_TENANT = 'platform';
const RECENT_FAILURES_LIMIT = 20;

/**
 * Operator view of the evaluation pipeline: live queue depth, interview
 * counts by evaluation state, the most recent hard failures, and a requeue
 * action so support can recover a stuck candidate without touching the DB.
 */
@Injectable()
export class AdminSystemService {
  private readonly logger = new Logger(AdminSystemService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: EvaluationQueueService,
    private readonly interviews: InterviewsService,
    private readonly audit: AuditService,
  ) {}

  async getSystemHealth(): Promise<SystemHealthDto> {
    const [queueStats, statusGroups, failures] = await Promise.all([
      this.queue.stats(),
      this.prisma.interview.groupBy({
        by: ['evaluationStatus'],
        _count: { _all: true },
      }),
      this.prisma.interview.findMany({
        where: { evaluationStatus: EvaluationStatus.FAILED },
        // Interview rows carry no updatedAt; newest interview first is the
        // closest stable proxy for "most recent failure".
        orderBy: { createdAt: 'desc' },
        take: RECENT_FAILURES_LIMIT,
        select: {
          id: true,
          candidateId: true,
          evaluationError: true,
          evaluationAttempts: true,
          createdAt: true,
          candidate: { select: { email: true } },
        },
      }),
    ]);

    const countFor = (status: EvaluationStatus): number =>
      statusGroups.find((g) => g.evaluationStatus === status)?._count._all ?? 0;

    return {
      queue: { backend: queueStats.backend, ...queueStats.counts },
      evaluations: {
        queued: countFor(EvaluationStatus.QUEUED),
        processing: countFor(EvaluationStatus.PROCESSING),
        failed: countFor(EvaluationStatus.FAILED),
        completed: countFor(EvaluationStatus.COMPLETED),
      },
      recentFailures: failures.map(
        (row): FailedEvaluationDto => ({
          interviewId: row.id,
          candidateId: row.candidateId,
          candidateEmail: row.candidate?.email ?? null,
          error: row.evaluationError,
          attempts: row.evaluationAttempts,
          createdAt: row.createdAt,
        }),
      ),
    };
  }

  /**
   * Re-enqueue a failed evaluation on the candidate's behalf. Delegates to
   * InterviewsService.enqueueEvaluation (which owns the status transitions
   * and dedup), passing the row's own candidateId to satisfy its ownership
   * check.
   */
  async requeueEvaluation(
    interviewId: string,
    actor: PlatformAdminActor,
  ): Promise<RequeueResultDto> {
    const row = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      select: { id: true, candidateId: true, conversationId: true },
    });
    if (!row) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }

    const result = await this.interviews.enqueueEvaluation(
      row.id,
      row.conversationId,
      row.candidateId,
    );

    this.logger.log(
      `Admin ${adminReferenceId(actor)} requeued evaluation for interview ${interviewId} (status=${result.status})`,
    );
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.system.requeue_evaluation',
      targetType: 'Interview',
      targetId: interviewId,
      metadata: { status: result.status },
    });

    return { interviewId, status: result.status };
  }
}
