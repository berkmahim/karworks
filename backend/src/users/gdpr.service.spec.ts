import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { mock, mockDeep, MockProxy, DeepMockProxy } from 'jest-mock-extended';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { GdprService } from './gdpr.service';

/**
 * GdprService unit tests. Prisma + AuditService are mocked. The anonymize
 * transaction is exercised by stubbing `$transaction` to invoke its callback
 * against a hand-rolled `tx` whose delegates return Prisma BatchPayload-shaped
 * `{ count }` results.
 */
describe('GdprService', () => {
  let service: GdprService;
  let prisma: DeepMockProxy<PrismaService>;
  let audit: MockProxy<AuditService>;

  beforeEach(async () => {
    prisma = mockDeep<PrismaService>();
    audit = mock<AuditService>();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        GdprService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    service = moduleRef.get(GdprService);
  });

  describe('exportUserData', () => {
    it('splits relations into top-level keys and records an audit event', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user_self',
        email: 'me@example.com',
        bio: 'hi',
        education: [{ id: 'e1' }],
        experiences: [{ id: 'x1' }],
        projects: [{ id: 'p1' }],
        cvAnalyses: [{ id: 'cv1' }, { id: 'cv2' }],
        globalReport: { id: 'g1' },
        interviews: [{ id: 'i1' }],
        sequentialInterviews: [{ id: 's1' }],
      } as never);

      const out = await service.exportUserData('user_self');

      expect(out.schemaVersion).toBe(1);
      expect(out.user).toMatchObject({
        id: 'user_self',
        email: 'me@example.com',
      });
      // Relations must NOT leak into the scalar `user` block.
      expect(out.user).not.toHaveProperty('education');
      expect(out.user).not.toHaveProperty('interviews');
      expect(out.education).toHaveLength(1);
      expect(out.cvAnalyses).toHaveLength(2);
      expect(out.interviews).toHaveLength(1);
      expect(out.globalReport).toEqual({ id: 'g1' });
      expect(typeof out.exportedAt).toBe('string');

      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'gdpr.data.export',
          actorUserId: 'user_self',
          clerkOrgId: 'user_self',
          targetId: 'user_self',
        }),
      );
    });

    it('returns null globalReport when none exists', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user_self',
        education: [],
        experiences: [],
        projects: [],
        cvAnalyses: [],
        globalReport: null,
        interviews: [],
        sequentialInterviews: [],
      } as never);

      const out = await service.exportUserData('user_self');
      expect(out.globalReport).toBeNull();
    });

    it('throws NotFoundException when the user is missing', async () => {
      prisma.user.findUnique.mockResolvedValue(null as never);
      await expect(service.exportUserData('ghost')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(audit.record).not.toHaveBeenCalled();
    });
  });

  describe('anonymizeAccount', () => {
    const buildTx = () => ({
      interview: {
        findMany: jest.fn().mockResolvedValue([{ id: 'i1' }, { id: 'i2' }]),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      user: { update: jest.fn().mockResolvedValue({}) },
      education: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      experience: { updateMany: jest.fn().mockResolvedValue({ count: 3 }) },
      project: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      cvAnalysis: { updateMany: jest.fn().mockResolvedValue({ count: 4 }) },
      globalReport: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      interviewEvaluation: {
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      scorecard: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      codingSubmission: {
        updateMany: jest.fn().mockResolvedValue({ count: 5 }),
      },
      codingHint: { updateMany: jest.fn().mockResolvedValue({ count: 3 }) },
      interviewVisualSignal: {
        deleteMany: jest.fn().mockResolvedValue({ count: 9 }),
      },
    });

    it('scrubs PII in a transaction, stamps anonymizedAt and audits', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user_self',
        anonymizedAt: null,
      } as never);
      const tx = buildTx();
      (prisma.$transaction as jest.Mock).mockImplementation(
        async (cb: (t: unknown) => Promise<unknown>) => cb(tx),
      );

      const out = await service.anonymizeAccount('user_self');

      expect(out.status).toBe('ANONYMIZED');
      expect(out.scrubbed).toEqual({
        education: 2,
        experiences: 3,
        projects: 1,
        cvAnalyses: 4,
        globalReport: 1,
        interviews: 2,
        visualSignals: 9,
      });

      // Camera-derived affect telemetry is hard-deleted for the owner.
      expect(tx.interviewVisualSignal.deleteMany).toHaveBeenCalledWith({
        where: { interviewId: { in: ['i1', 'i2'] } },
      });
      // The evaluation's visual summary fields are scrubbed too.
      expect(tx.interviewEvaluation.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            visualAnalysis: Prisma.JsonNull,
            visualConfidenceScore: null,
          }),
        }),
      );

      // Email is tombstoned and PII fields nulled on the User row.
      expect(tx.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user_self' },
          data: expect.objectContaining({
            email: 'anonymized+user_self@deleted.invalid',
            bio: null,
            cvText: null,
            githubUrl: null,
            resumeUrl: null,
          }),
        }),
      );
      // Nullable Json columns scrubbed with Prisma.JsonNull.
      expect(tx.cvAnalysis.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ redFlags: Prisma.JsonNull }),
        }),
      );
      // Interview-scoped tables scrubbed against the discovered ids.
      expect(tx.codingSubmission.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { interviewId: { in: ['i1', 'i2'] } },
        }),
      );

      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'gdpr.account.anonymize' }),
      );
    });

    it('is idempotent — already-anonymized accounts skip the transaction', async () => {
      const when = new Date('2026-01-01T00:00:00.000Z');
      prisma.user.findUnique.mockResolvedValue({
        id: 'user_self',
        anonymizedAt: when,
      } as never);

      const out = await service.anonymizeAccount('user_self');

      expect(out.status).toBe('ANONYMIZED');
      expect(out.anonymizedAt).toBe(when.toISOString());
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('skips interview-scoped scrubs when the user has no interviews', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user_self',
        anonymizedAt: null,
      } as never);
      const tx = buildTx();
      tx.interview.findMany.mockResolvedValue([]);
      (prisma.$transaction as jest.Mock).mockImplementation(
        async (cb: (t: unknown) => Promise<unknown>) => cb(tx),
      );

      const out = await service.anonymizeAccount('user_self');

      expect(out.scrubbed.interviews).toBe(0);
      expect(out.scrubbed.visualSignals).toBe(0);
      expect(tx.interview.updateMany).not.toHaveBeenCalled();
      expect(tx.codingSubmission.updateMany).not.toHaveBeenCalled();
      expect(tx.interviewVisualSignal.deleteMany).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the user is missing', async () => {
      prisma.user.findUnique.mockResolvedValue(null as never);
      await expect(service.anonymizeAccount('ghost')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
