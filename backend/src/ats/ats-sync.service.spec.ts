import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { mock, mockDeep, MockProxy, DeepMockProxy } from 'jest-mock-extended';
import { AtsProvider, IntegrationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AtsSyncService } from './ats-sync.service';
import { encryptCredential } from '../common/crypto/credential-cipher';

/**
 * AtsSyncService unit tests. Prisma + Audit are mocked. The encryption util is
 * real (driven by a test ATS_CREDENTIAL_KEY) so we exercise the actual
 * encrypt-at-rest path. The engine is provider-agnostic; we drive the
 * test/sync paths with a still-stubbed provider (LEVER) so the "persist ERROR +
 * honest message" behavior is asserted without making real HTTP calls.
 * Greenhouse's live HTTP behavior is covered by `greenhouse.adapter.spec.ts`.
 */
describe('AtsSyncService', () => {
  let service: AtsSyncService;
  let prisma: DeepMockProxy<PrismaService>;
  let audit: MockProxy<AuditService>;

  const ORIGINAL_KEY = process.env.ATS_CREDENTIAL_KEY;

  const baseRow = (overrides: Record<string, unknown> = {}) => ({
    id: 'ats1',
    clerkOrgId: 'org_a',
    provider: AtsProvider.GREENHOUSE,
    status: IntegrationStatus.DISCONNECTED,
    externalTenantId: null,
    encryptedCredentials: encryptCredential('gh_token'),
    lastError: null,
    lastSyncAt: null,
    createdByUserId: 'rec1',
    updatedByUserId: 'rec1',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  beforeAll(() => {
    process.env.ATS_CREDENTIAL_KEY = 'test-ats-key';
  });

  afterAll(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.ATS_CREDENTIAL_KEY;
    else process.env.ATS_CREDENTIAL_KEY = ORIGINAL_KEY;
  });

  beforeEach(async () => {
    prisma = mockDeep<PrismaService>();
    audit = mock<AuditService>();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        AtsSyncService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    service = moduleRef.get(AtsSyncService);
  });

  describe('storeCredentials', () => {
    it('encrypts the credential at rest and audits', async () => {
      prisma.atsIntegration.upsert.mockResolvedValue(baseRow() as never);

      const out = await service.storeCredentials(
        'org_a',
        'rec1',
        AtsProvider.GREENHOUSE,
        'gh_token',
      );

      const call = prisma.atsIntegration.upsert.mock.calls[0][0] as {
        create: { encryptedCredentials: string };
      };
      // Stored value must be ciphertext, never the plaintext token.
      expect(call.create.encryptedCredentials).not.toContain('gh_token');
      expect(call.create.encryptedCredentials.startsWith('v1:')).toBe(true);

      // Response exposes presence, never the secret itself.
      expect(out).not.toHaveProperty('encryptedCredentials');
      expect(out.hasCredentials).toBe(true);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'ats.credentials.store' }),
      );
    });
  });

  describe('testConnection', () => {
    it('persists ERROR + an honest message for a not-implemented provider', async () => {
      const leverRow = baseRow({ provider: AtsProvider.LEVER });
      prisma.atsIntegration.findUnique.mockResolvedValue(leverRow as never);
      prisma.atsIntegration.update.mockResolvedValue(leverRow as never);

      const out = await service.testConnection(
        'org_a',
        'rec1',
        AtsProvider.LEVER,
      );

      expect(out.ok).toBe(false);
      expect(out.message).toMatch(/not implemented/i);
      expect(prisma.atsIntegration.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: IntegrationStatus.ERROR,
            lastError: expect.stringMatching(/not implemented/i),
          }),
        }),
      );
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'ats.connection.test' }),
      );
    });

    it('404s when no integration is configured', async () => {
      prisma.atsIntegration.findUnique.mockResolvedValue(null as never);
      await expect(
        service.testConnection('org_a', 'rec1', AtsProvider.LEVER),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('400s when credentials are not stored yet', async () => {
      prisma.atsIntegration.findUnique.mockResolvedValue(
        baseRow({ encryptedCredentials: null }) as never,
      );
      await expect(
        service.testConnection('org_a', 'rec1', AtsProvider.GREENHOUSE),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('syncCandidate', () => {
    it('assembles an org-scoped payload and records the attempt', async () => {
      const leverRow = baseRow({ provider: AtsProvider.LEVER });
      prisma.atsIntegration.findUnique.mockResolvedValue(leverRow as never);
      prisma.sequentialInterview.findUnique.mockResolvedValue({
        id: 'flow1',
        clerkOrgId: 'org_a',
        status: 'COMPLETED',
        completedAt: new Date(),
        technicalInterviewId: 'tech1',
        candidate: { email: 'cand@example.com' },
        job: { title: 'Backend Engineer' },
      } as never);
      prisma.interviewEvaluation.findUnique.mockResolvedValue({
        overallScore: 82,
      } as never);
      prisma.atsIntegration.update.mockResolvedValue(leverRow as never);

      const out = await service.syncCandidate(
        'org_a',
        'rec1',
        AtsProvider.LEVER,
        'flow1',
      );

      expect(out.ok).toBe(false);
      expect(out.message).toMatch(/not implemented/i);
      expect(prisma.atsIntegration.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ lastSyncAt: expect.any(Date) }),
        }),
      );
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'ats.candidate.sync' }),
      );
    });

    it('404s when the flow belongs to another tenant', async () => {
      prisma.atsIntegration.findUnique.mockResolvedValue(baseRow() as never);
      prisma.sequentialInterview.findUnique.mockResolvedValue({
        id: 'flow1',
        clerkOrgId: 'org_OTHER',
        candidate: { email: 'x@example.com' },
        job: null,
      } as never);

      await expect(
        service.syncCandidate('org_a', 'rec1', AtsProvider.GREENHOUSE, 'flow1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
