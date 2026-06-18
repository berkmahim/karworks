import { NotFoundException } from '@nestjs/common';
import {
  EvaluationStatus,
  PlatformAdminRole,
  PlatformAdminStatus,
} from '@prisma/client';
import { DeepMockProxy, mockDeep, mockReset } from 'jest-mock-extended';
import { AuditService } from '../audit/audit.service';
import { EvaluationQueueService } from '../interviews/evaluation-queue.service';
import { InterviewsService } from '../interviews/interviews.service';
import { PrismaService } from '../prisma/prisma.service';
import { type PlatformAdminActor } from './admin-actor';
import { AdminSystemService } from './admin-system.service';

describe('AdminSystemService', () => {
  let service: AdminSystemService;
  let prisma: DeepMockProxy<PrismaService>;
  const queue = {
    stats: jest.fn().mockResolvedValue({
      backend: 'bullmq' as const,
      counts: { waiting: 2, active: 1, delayed: 0, failed: 3 },
    }),
  };
  const interviews = {
    enqueueEvaluation: jest
      .fn()
      .mockResolvedValue({ status: EvaluationStatus.QUEUED, error: null }),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const actor: PlatformAdminActor = {
    adminId: 'adm_1',
    email: 'admin@karworks.ai',
    clerkUserId: 'user_admin',
    role: PlatformAdminRole.SUPER_ADMIN,
    status: PlatformAdminStatus.ACTIVE,
    source: 'db',
  };

  beforeEach(() => {
    prisma = mockDeep<PrismaService>();
    service = new AdminSystemService(
      prisma,
      queue as unknown as EvaluationQueueService,
      interviews as unknown as InterviewsService,
      audit as unknown as AuditService,
    );
    queue.stats.mockClear();
    interviews.enqueueEvaluation.mockClear();
    audit.record.mockClear();
  });

  afterEach(() => mockReset(prisma));

  describe('getSystemHealth', () => {
    it('combines queue stats, status counts, and recent failures', async () => {
      prisma.interview.groupBy.mockResolvedValue([
        { evaluationStatus: EvaluationStatus.FAILED, _count: { _all: 4 } },
        { evaluationStatus: EvaluationStatus.COMPLETED, _count: { _all: 90 } },
      ] as never);
      prisma.interview.findMany.mockResolvedValue([
        {
          id: 'iv1',
          candidateId: 'user_1',
          evaluationError: 'Gemini 503',
          evaluationAttempts: 3,
          createdAt: new Date('2026-06-10T10:00:00Z'),
          candidate: { email: 'a@b.c' },
        },
      ] as never);

      const health = await service.getSystemHealth();

      expect(health.queue).toEqual({
        backend: 'bullmq',
        waiting: 2,
        active: 1,
        delayed: 0,
        failed: 3,
      });
      expect(health.evaluations).toEqual({
        queued: 0,
        processing: 0,
        failed: 4,
        completed: 90,
      });
      expect(health.recentFailures).toEqual([
        expect.objectContaining({
          interviewId: 'iv1',
          candidateEmail: 'a@b.c',
          error: 'Gemini 503',
          attempts: 3,
        }),
      ]);
    });
  });

  describe('requeueEvaluation', () => {
    it('404s for an unknown interview', async () => {
      prisma.interview.findUnique.mockResolvedValue(null);

      await expect(
        service.requeueEvaluation('missing', actor),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(interviews.enqueueEvaluation).not.toHaveBeenCalled();
    });

    it("re-enqueues on the candidate's behalf and audits the action", async () => {
      prisma.interview.findUnique.mockResolvedValue({
        id: 'iv1',
        candidateId: 'user_1',
        conversationId: 'conv_1',
      } as never);

      const result = await service.requeueEvaluation('iv1', actor);

      expect(interviews.enqueueEvaluation).toHaveBeenCalledWith(
        'iv1',
        'conv_1',
        'user_1',
      );
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'admin.system.requeue_evaluation',
          targetId: 'iv1',
          actorUserId: `admin:${actor.adminId}`,
          actorAdminId: actor.adminId,
          actorEmail: actor.email,
        }),
      );
      expect(result).toEqual({
        interviewId: 'iv1',
        status: EvaluationStatus.QUEUED,
      });
    });
  });
});
