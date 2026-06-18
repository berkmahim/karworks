import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  InterviewStatus,
  OrganizationAccountStatus,
  PlatformAdmin,
  PlatformAdminRole,
  PlatformAdminStatus,
  UserAccountStatus,
  UserRole,
} from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { AuditService } from '../audit/audit.service';
import { CreditsService } from '../credits/credits.service';
import { PrismaService } from '../prisma/prisma.service';
import { type PlatformAdminActor } from './admin-actor';
import { AdminAuthService } from './admin-auth.service';
import { AdminClerkService } from './admin-clerk.service';
import { AdminService } from './admin.service';

const ACTOR_ID = 'user_super_admin';
const TARGET_ID = 'user_support';
const FIXED_DATE = new Date('2026-06-09T10:00:00.000Z');

const actor: PlatformAdminActor = {
  adminId: 'adm_super',
  email: 'super@karworks.ai',
  clerkUserId: ACTOR_ID,
  role: PlatformAdminRole.SUPER_ADMIN,
  status: PlatformAdminStatus.ACTIVE,
  source: 'db',
};

function makeAdmin(overrides: Partial<PlatformAdmin> = {}): PlatformAdmin {
  return {
    id: 'adm_1',
    clerkUserId: TARGET_ID,
    role: PlatformAdminRole.SUPPORT,
    status: PlatformAdminStatus.ACTIVE,
    email: 'support@karworks.ai',
    invitationId: null,
    invitationSentAt: null,
    invitationAcceptedAt: null,
    suspendedAt: null,
    suspensionReason: null,
    createdByAdminId: actor.adminId,
    updatedByAdminId: actor.adminId,
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    ...overrides,
  };
}

describe('AdminService', () => {
  let service: AdminService;
  const mockPrisma = mockDeep<PrismaService>();
  const mockAudit = { record: jest.fn().mockResolvedValue(undefined) };
  const mockAdminAuth = {
    envAdminIds: jest.fn(() => [] as string[]),
    isEnvAdmin: jest.fn(() => false),
  };
  const mockAdminClerk = {
    normalizeEmail: jest.fn((email: string) => email.trim().toLowerCase()),
    createApplicationInvitation: jest.fn().mockResolvedValue({ id: 'inv_1' }),
  };
  const mockCredits = {
    grant: jest.fn(),
    spend: jest.fn(),
  };

  beforeEach(() => {
    mockReset(mockPrisma);
    jest.clearAllMocks();
    mockAdminAuth.envAdminIds.mockReturnValue([]);
    service = new AdminService(
      mockPrisma,
      mockAudit as unknown as AuditService,
      mockAdminAuth as unknown as AdminAuthService,
      mockAdminClerk as unknown as AdminClerkService,
      mockCredits as unknown as CreditsService,
    );
  });

  it('returns the current admin context without exposing Clerk as primary id', () => {
    expect(service.getMe(actor)).toEqual({
      adminId: actor.adminId,
      email: actor.email,
      role: PlatformAdminRole.SUPER_ADMIN,
      source: 'db',
    });
  });

  it('aggregates overview metrics across platform tables', async () => {
    mockPrisma.user.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(7)
      .mockResolvedValueOnce(3);
    mockPrisma.orgMember.findMany.mockResolvedValue([
      { clerkOrgId: 'org_1' },
      { clerkOrgId: 'org_2' },
    ] as never);
    mockPrisma.jobPosting.count.mockResolvedValue(5);
    mockPrisma.interview.count
      .mockResolvedValueOnce(20)
      .mockResolvedValueOnce(12)
      .mockResolvedValueOnce(2);
    mockPrisma.coupon.count.mockResolvedValue(4);
    mockPrisma.platformAdmin.count.mockResolvedValue(1);

    const result = await service.overview();

    expect(result).toMatchObject({
      totalUsers: 10,
      candidateUsers: 7,
      recruiterUsers: 3,
      organizations: 2,
      activeCoupons: 4,
      platformAdmins: 1,
    });
    expect(mockPrisma.user.count).toHaveBeenNthCalledWith(2, {
      where: { role: UserRole.CANDIDATE },
    });
    expect(mockPrisma.interview.count).toHaveBeenNthCalledWith(2, {
      where: { status: InterviewStatus.COMPLETED },
    });
  });

  it('creates an invited admin by email and audits the platform actor', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(null);
    mockPrisma.platformAdmin.create.mockResolvedValue(
      makeAdmin({
        clerkUserId: null,
        status: PlatformAdminStatus.INVITED,
        invitationId: 'inv_1',
      }),
    );

    const result = await service.createAdmin(actor, {
      email: ' Support@Karworks.ai ',
      role: PlatformAdminRole.SUPPORT,
      notify: false,
    });

    expect(result).toMatchObject({
      id: 'adm_1',
      email: 'support@karworks.ai',
      status: PlatformAdminStatus.INVITED,
      authLinked: false,
    });
    expect(mockAdminClerk.createApplicationInvitation).toHaveBeenCalledWith({
      email: 'support@karworks.ai',
      role: PlatformAdminRole.SUPPORT,
      notify: false,
    });
    expect(mockPrisma.platformAdmin.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'support@karworks.ai',
        role: PlatformAdminRole.SUPPORT,
        status: PlatformAdminStatus.INVITED,
        invitationId: 'inv_1',
        invitationSentAt: expect.any(Date),
        createdByAdminId: actor.adminId,
        updatedByAdminId: actor.adminId,
      }),
    });
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actorAdminId: actor.adminId,
        actorEmail: actor.email,
        action: 'admin.roster.create',
        targetId: 'adm_1',
      }),
    );
  });

  it('turns duplicate admin emails into a conflict', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(makeAdmin());

    await expect(
      service.createAdmin(actor, {
        email: 'support@karworks.ai',
        role: PlatformAdminRole.SUPPORT,
      }),
    ).rejects.toThrow(ConflictException);
    expect(mockAdminClerk.createApplicationInvitation).not.toHaveBeenCalled();
  });

  it('updates an existing admin by admin id', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(makeAdmin());
    mockPrisma.platformAdmin.update.mockResolvedValue(
      makeAdmin({ role: PlatformAdminRole.OPERATIONS }),
    );

    const result = await service.updateAdmin('adm_1', actor, {
      role: PlatformAdminRole.OPERATIONS,
    });

    expect(result.role).toBe(PlatformAdminRole.OPERATIONS);
    expect(mockPrisma.platformAdmin.update).toHaveBeenCalledWith({
      where: { id: 'adm_1' },
      data: expect.objectContaining({
        role: PlatformAdminRole.OPERATIONS,
        updatedByAdminId: actor.adminId,
      }),
    });
  });

  it('throws 404 before updating a missing admin', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(null);

    await expect(
      service.updateAdmin('missing', actor, {
        role: PlatformAdminRole.SUPER_ADMIN,
      }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.platformAdmin.update).not.toHaveBeenCalled();
  });

  it('deletes an existing admin by admin id and audits it', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(makeAdmin());
    mockPrisma.platformAdmin.delete.mockResolvedValue(makeAdmin());

    await service.removeAdmin('adm_1', actor);

    expect(mockPrisma.platformAdmin.delete).toHaveBeenCalledWith({
      where: { id: 'adm_1' },
    });
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.roster.delete' }),
    );
  });

  it('surfaces env-bootstrap admins as read-only roster entries', async () => {
    mockAdminAuth.envAdminIds.mockReturnValue(['user_env_super']);
    mockPrisma.platformAdmin.findMany.mockResolvedValue([makeAdmin()]);

    const result = await service.listAdmins();

    expect(result).toHaveLength(2);
    expect(result.find((entry) => entry.source === 'env')).toMatchObject({
      id: null,
      clerkUserId: 'user_env_super',
      role: PlatformAdminRole.SUPER_ADMIN,
      status: PlatformAdminStatus.ACTIVE,
    });
  });

  it('refuses to suspend the last active super admin', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(
      makeAdmin({ role: PlatformAdminRole.SUPER_ADMIN }),
    );
    mockPrisma.platformAdmin.count.mockResolvedValue(0);

    await expect(
      service.updateAdmin('adm_1', actor, {
        status: PlatformAdminStatus.SUSPENDED,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.platformAdmin.update).not.toHaveBeenCalled();
  });

  it('allows demoting a super admin when ADMIN_USER_IDS is set', async () => {
    mockAdminAuth.envAdminIds.mockReturnValue(['user_env']);
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(
      makeAdmin({ role: PlatformAdminRole.SUPER_ADMIN }),
    );
    mockPrisma.platformAdmin.update.mockResolvedValue(
      makeAdmin({ role: PlatformAdminRole.SUPPORT }),
    );

    await service.updateAdmin('adm_1', actor, {
      role: PlatformAdminRole.SUPPORT,
    });
    expect(mockPrisma.platformAdmin.update).toHaveBeenCalled();
  });

  it('searches users with counts, status, and credit balances', async () => {
    const user = {
      id: 'user_1',
      email: 'candidate@example.com',
      role: UserRole.CANDIDATE,
      status: UserAccountStatus.ACTIVE,
      suspensionReason: null,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
      anonymizedAt: null,
      creditAccount: { balance: 42 },
      _count: { interviews: 3, jobPostings: 0 },
    };
    mockPrisma.user.count.mockResolvedValue(1);
    mockPrisma.user.findMany.mockResolvedValue([user] as never);

    const result = await service.listUsers({ search: 'candidate' });

    expect(result.rows[0]).toMatchObject({
      id: 'user_1',
      status: UserAccountStatus.ACTIVE,
      creditBalance: 42,
      interviewCount: 3,
    });
  });

  it('suspends product users with platform-admin audit metadata', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user_1',
      email: 'candidate@example.com',
      role: UserRole.CANDIDATE,
    } as never);
    mockPrisma.user.update.mockResolvedValue({} as never);
    jest.spyOn(service, 'getUserDetail').mockResolvedValue({
      id: 'user_1',
    } as never);

    await service.updateUserStatus('user_1', actor, {
      status: UserAccountStatus.SUSPENDED,
      reason: 'fraud review',
    });

    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user_1' },
      data: expect.objectContaining({
        status: UserAccountStatus.SUSPENDED,
        suspensionReason: 'fraud review',
        suspendedByAdminId: actor.adminId,
      }),
    });
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actorAdminId: actor.adminId,
        action: 'admin.user.status.update',
      }),
    );
  });

  it('adjusts credits through CreditsService.grant and audits', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user_1',
      email: 'candidate@example.com',
      role: UserRole.CANDIDATE,
    } as never);
    mockCredits.grant.mockResolvedValue(75);

    const result = await service.adjustUserCredits('user_1', actor, {
      amount: 25,
      note: 'Beta compensation',
    });

    expect(result).toEqual({ userId: 'user_1', balance: 75 });
    expect(mockCredits.grant).toHaveBeenCalledWith(
      'user_1',
      25,
      expect.objectContaining({
        reason: 'ADMIN_ADJUSTMENT',
        referenceId: actor.adminId,
        metadata: {
          note: 'Beta compensation',
          actorAdminId: actor.adminId,
          actorEmail: actor.email,
        },
      }),
    );
  });

  it('lists organizations from membership/settings/job snapshots', async () => {
    mockPrisma.orgMember.findMany.mockResolvedValue([
      { clerkOrgId: 'org_1', role: 'org:admin' },
      { clerkOrgId: 'org_1', role: 'org:member' },
      { clerkOrgId: 'org_2', role: 'org:member' },
    ] as never);
    mockPrisma.recruiterOrgSettings.findMany.mockResolvedValue([
      {
        clerkOrgId: 'org_1',
        status: OrganizationAccountStatus.ACTIVE,
        suspendedAt: null,
        suspensionReason: null,
        suspendedByAdminId: null,
        retentionDays: 365,
        transcriptVisibility: 'RECRUITERS',
        exportEnabled: true,
        requireScorecard: false,
        seatLimit: 5,
        updatedByUserId: null,
        createdAt: FIXED_DATE,
        updatedAt: FIXED_DATE,
      },
    ] as never);
    mockPrisma.jobPosting.groupBy.mockResolvedValue([
      { clerkOrgId: 'org_1', _count: { id: 4 } },
    ] as never);

    const result = await service.listOrganizations();

    expect(result[0]).toMatchObject({
      clerkOrgId: 'org_1',
      status: OrganizationAccountStatus.ACTIVE,
      memberCount: 2,
      orgAdminCount: 1,
      jobPostingCount: 4,
      seatLimit: 5,
    });
  });

  it('lists platform-wide audit with admin actor fields', async () => {
    mockPrisma.auditLog.count.mockResolvedValue(1);
    mockPrisma.auditLog.findMany.mockResolvedValue([
      {
        id: 'audit_1',
        clerkOrgId: 'platform',
        actorUserId: `admin:${actor.adminId}`,
        actorAdminId: actor.adminId,
        actorEmail: actor.email,
        action: 'admin.credits.adjust',
        targetType: 'User',
        targetId: 'user_1',
        metadata: null,
        createdAt: FIXED_DATE,
      },
    ] as never);

    const result = await service.listPlatformAudit({ search: 'credits' });

    expect(result.rows[0]).toMatchObject({
      action: 'admin.credits.adjust',
      actorAdminId: actor.adminId,
      actorEmail: actor.email,
    });
  });
});
