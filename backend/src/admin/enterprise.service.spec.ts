import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  EnterpriseAccountStatus,
  EnterpriseActivityType,
  EnterpriseApprovalStatus,
  OrganizationAccountStatus,
  PlatformAdminRole,
  PlatformAdminStatus,
  TranscriptVisibility,
} from '@prisma/client';
import { DeepMockProxy, mockDeep, mockReset } from 'jest-mock-extended';
import { AuditService } from '../audit/audit.service';
import { OrgMembersService } from '../org/org-members.service';
import { PrismaService } from '../prisma/prisma.service';
import { type PlatformAdminActor } from './admin-actor';
import { EnterpriseService } from './enterprise.service';

const FIXED_DATE = new Date('2026-06-18T10:00:00.000Z');

const superActor: PlatformAdminActor = {
  adminId: 'adm_super',
  email: 'super@karworks.ai',
  clerkUserId: 'user_super',
  role: PlatformAdminRole.SUPER_ADMIN,
  status: PlatformAdminStatus.ACTIVE,
  source: 'db',
};

const salesActor: PlatformAdminActor = {
  ...superActor,
  adminId: 'adm_sales',
  email: 'sales@karworks.ai',
  role: PlatformAdminRole.SALES,
};

const operationsActor: PlatformAdminActor = {
  ...superActor,
  adminId: 'adm_ops',
  email: 'ops@karworks.ai',
  role: PlatformAdminRole.OPERATIONS,
};

function account(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ent_1',
    companyName: 'Acme Corp',
    status: EnterpriseAccountStatus.LEAD,
    ownerAdminId: null,
    clerkOrgId: null,
    primaryContactEmail: 'buyer@acme.test',
    primaryContactName: 'Buyer',
    notes: null,
    desiredSeatLimit: null,
    desiredRetentionDays: null,
    desiredTranscriptVisibility: null,
    desiredExportEnabled: null,
    desiredRequireScorecard: null,
    desiredConfig: null,
    createdByAdminId: superActor.adminId,
    updatedByAdminId: superActor.adminId,
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    ...overrides,
  };
}

function accountDetail(overrides: Record<string, unknown> = {}) {
  return {
    ...account(overrides),
    tasks: [],
    approvals: [],
    activities: [],
  };
}

describe('EnterpriseService', () => {
  let service: EnterpriseService;
  let prisma: DeepMockProxy<PrismaService>;
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const orgMembers = { countForOrg: jest.fn().mockResolvedValue(4) };

  beforeEach(() => {
    prisma = mockDeep<PrismaService>();
    service = new EnterpriseService(
      prisma,
      audit as unknown as AuditService,
      orgMembers as unknown as OrgMembersService,
    );
  });

  afterEach(() => {
    mockReset(prisma);
    audit.record.mockClear();
    orgMembers.countForOrg.mockClear();
  });

  it('creates a sales-owned lead and records platform audit metadata', async () => {
    prisma.enterpriseAccount.create.mockResolvedValue(
      account({
        status: EnterpriseAccountStatus.QUALIFIED,
        ownerAdminId: salesActor.adminId,
      }) as never,
    );
    prisma.enterpriseAccount.findUnique.mockResolvedValue(
      accountDetail({
        status: EnterpriseAccountStatus.QUALIFIED,
        ownerAdminId: salesActor.adminId,
      }) as never,
    );

    const result = await service.createAccount(salesActor, {
      companyName: ' Acme Corp ',
      status: EnterpriseAccountStatus.QUALIFIED,
      ownerAdminId: salesActor.adminId,
      primaryContactEmail: 'buyer@acme.test',
    });

    expect(result).toMatchObject({
      companyName: 'Acme Corp',
      status: EnterpriseAccountStatus.QUALIFIED,
      ownerAdminId: salesActor.adminId,
    });
    expect(prisma.enterpriseAccount.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyName: 'Acme Corp',
        createdByAdminId: salesActor.adminId,
        updatedByAdminId: salesActor.adminId,
      }),
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actorAdminId: salesActor.adminId,
        actorEmail: salesActor.email,
        action: 'admin.enterprise.account.create',
      }),
    );
  });

  it('blocks support admins from creating enterprise leads', async () => {
    await expect(
      service.createAccount(
        { ...superActor, role: PlatformAdminRole.SUPPORT },
        { companyName: 'Nope' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.enterpriseAccount.create).not.toHaveBeenCalled();
  });

  it('blocks sales admins from changing onboarding configuration', async () => {
    prisma.enterpriseAccount.findUnique.mockResolvedValue(account() as never);

    await expect(
      service.updateAccount('ent_1', salesActor, { desiredSeatLimit: 50 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.enterpriseAccount.update).not.toHaveBeenCalled();
  });

  it('rejects invalid lifecycle jumps', async () => {
    prisma.enterpriseAccount.findUnique.mockResolvedValue(account() as never);

    await expect(
      service.updateAccount('ent_1', superActor, {
        status: EnterpriseAccountStatus.ACTIVE,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates an operations-owned onboarding account and records activity', async () => {
    prisma.enterpriseAccount.findUnique
      .mockResolvedValueOnce(
        account({ status: EnterpriseAccountStatus.CONTRACTING }) as never,
      )
      .mockResolvedValueOnce(
        accountDetail({
          status: EnterpriseAccountStatus.ONBOARDING,
          desiredSeatLimit: 25,
        }) as never,
      );
    prisma.enterpriseAccount.update.mockResolvedValue(
      account({
        status: EnterpriseAccountStatus.ONBOARDING,
        desiredSeatLimit: 25,
      }) as never,
    );
    prisma.enterpriseActivity.create.mockResolvedValue({} as never);

    const result = await service.updateAccount('ent_1', operationsActor, {
      status: EnterpriseAccountStatus.ONBOARDING,
      desiredSeatLimit: 25,
    });

    expect(result.status).toBe(EnterpriseAccountStatus.ONBOARDING);
    expect(prisma.enterpriseActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: EnterpriseActivityType.STATUS_CHANGE,
        actorAdminId: operationsActor.adminId,
      }),
    });
  });

  it('applies desired enterprise config to linked organization settings', async () => {
    prisma.enterpriseAccount.findUnique
      .mockResolvedValueOnce(
        account({
          status: EnterpriseAccountStatus.ONBOARDING,
          clerkOrgId: 'org_1',
          desiredSeatLimit: 100,
          desiredRetentionDays: 730,
          desiredTranscriptVisibility: TranscriptVisibility.HIRING_TEAM,
          desiredExportEnabled: true,
          desiredRequireScorecard: true,
        }) as never,
      )
      .mockResolvedValueOnce(
        accountDetail({
          clerkOrgId: 'org_1',
          desiredSeatLimit: 100,
          desiredRetentionDays: 730,
        }) as never,
      );
    prisma.recruiterOrgSettings.upsert.mockResolvedValue({
      clerkOrgId: 'org_1',
      status: OrganizationAccountStatus.ACTIVE,
      suspendedAt: null,
      suspensionReason: null,
      suspendedByAdminId: null,
      retentionDays: 730,
      transcriptVisibility: TranscriptVisibility.HIRING_TEAM,
      exportEnabled: true,
      requireScorecard: true,
      seatLimit: 100,
      updatedByUserId: operationsActor.adminId,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    } as never);
    prisma.enterpriseActivity.create.mockResolvedValue({} as never);

    await service.applyConfig('ent_1', operationsActor);

    expect(prisma.recruiterOrgSettings.upsert).toHaveBeenCalledWith({
      where: { clerkOrgId: 'org_1' },
      create: expect.objectContaining({
        clerkOrgId: 'org_1',
        seatLimit: 100,
        retentionDays: 730,
      }),
      update: expect.objectContaining({
        seatLimit: 100,
        retentionDays: 730,
      }),
    });
    expect(prisma.enterpriseActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: EnterpriseActivityType.CONFIG_APPLIED,
      }),
    });
  });

  it('requires org linkage before applying config', async () => {
    prisma.enterpriseAccount.findUnique.mockResolvedValue(account() as never);

    await expect(
      service.applyConfig('ent_1', operationsActor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires operations or super admin to decide approvals', async () => {
    prisma.enterpriseApproval.findFirst.mockResolvedValue({
      id: 'app_1',
      accountId: 'ent_1',
      title: 'Discount approval',
      status: EnterpriseApprovalStatus.PENDING,
    } as never);

    await expect(
      service.decideApproval('ent_1', 'app_1', salesActor, {
        status: EnterpriseApprovalStatus.APPROVED,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns 404 for missing enterprise accounts', async () => {
    prisma.enterpriseAccount.findUnique.mockResolvedValue(null);

    await expect(service.getAccount('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
