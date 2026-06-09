import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  InterviewStatus,
  PlatformAdmin,
  PlatformAdminRole,
  UserRole,
} from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { AdminService } from './admin.service';
import { AdminAuthService } from './admin-auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreditsService } from '../credits/credits.service';

const ACTOR_ID = 'user_super_admin';
const TARGET_ID = 'user_support';
const FIXED_DATE = new Date('2026-06-09T10:00:00.000Z');

function makeAdmin(overrides: Partial<PlatformAdmin> = {}): PlatformAdmin {
  return {
    id: 'adm_1',
    clerkUserId: TARGET_ID,
    role: PlatformAdminRole.SUPPORT,
    email: 'support@karworks.ai',
    createdBy: ACTOR_ID,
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
  const mockCredits = {
    grant: jest.fn(),
    spend: jest.fn(),
  };

  beforeEach(() => {
    mockReset(mockPrisma);
    jest.clearAllMocks();
    mockAdminAuth.envAdminIds.mockReturnValue([]);
    mockAdminAuth.isEnvAdmin.mockReturnValue(false);
    service = new AdminService(
      mockPrisma,
      mockAudit as unknown as AuditService,
      mockAdminAuth as unknown as AdminAuthService,
      mockCredits as unknown as CreditsService,
    );
  });

  it('returns the current admin context', () => {
    expect(
      service.getMe(ACTOR_ID, {
        role: PlatformAdminRole.SUPER_ADMIN,
        source: 'env',
      }),
    ).toEqual({
      clerkUserId: ACTOR_ID,
      role: PlatformAdminRole.SUPER_ADMIN,
      source: 'env',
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
    ]);
    mockPrisma.jobPosting.count.mockResolvedValue(5);
    mockPrisma.interview.count
      .mockResolvedValueOnce(20)
      .mockResolvedValueOnce(12)
      .mockResolvedValueOnce(2);
    mockPrisma.coupon.count.mockResolvedValue(4);
    mockPrisma.platformAdmin.count.mockResolvedValue(1);

    const result = await service.overview();

    expect(result).toEqual({
      totalUsers: 10,
      candidateUsers: 7,
      recruiterUsers: 3,
      organizations: 2,
      jobPostings: 5,
      interviews: 20,
      completedInterviews: 12,
      flaggedInterviews: 2,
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

  it('creates an admin roster row and audits the grant', async () => {
    mockPrisma.platformAdmin.create.mockResolvedValue(makeAdmin());

    const result = await service.createAdmin(ACTOR_ID, {
      clerkUserId: ` ${TARGET_ID} `,
      role: PlatformAdminRole.SUPPORT,
      email: ' support@karworks.ai ',
    });

    expect(result.clerkUserId).toBe(TARGET_ID);
    expect(mockPrisma.platformAdmin.create).toHaveBeenCalledWith({
      data: {
        clerkUserId: TARGET_ID,
        role: PlatformAdminRole.SUPPORT,
        email: 'support@karworks.ai',
        createdBy: ACTOR_ID,
      },
    });
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        clerkOrgId: 'platform',
        action: 'admin.roster.create',
        targetId: TARGET_ID,
      }),
    );
  });

  it('turns duplicate roster grants into a conflict', async () => {
    mockPrisma.platformAdmin.create.mockRejectedValue(
      Object.assign(new Error('duplicate'), { code: 'P2002' }),
    );

    await expect(
      service.createAdmin(ACTOR_ID, {
        clerkUserId: TARGET_ID,
        role: PlatformAdminRole.SUPPORT,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('updates an existing admin and audits it', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(makeAdmin());
    mockPrisma.platformAdmin.update.mockResolvedValue(
      makeAdmin({ role: PlatformAdminRole.SUPER_ADMIN, email: null }),
    );

    const result = await service.updateAdmin(TARGET_ID, ACTOR_ID, {
      role: PlatformAdminRole.SUPER_ADMIN,
      email: null,
    });

    expect(result.role).toBe(PlatformAdminRole.SUPER_ADMIN);
    expect(mockPrisma.platformAdmin.update).toHaveBeenCalledWith({
      where: { clerkUserId: TARGET_ID },
      data: { role: PlatformAdminRole.SUPER_ADMIN, email: null },
    });
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.roster.update' }),
    );
  });

  it('throws 404 before updating a missing admin', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(null);

    await expect(
      service.updateAdmin(TARGET_ID, ACTOR_ID, {
        role: PlatformAdminRole.SUPER_ADMIN,
      }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.platformAdmin.update).not.toHaveBeenCalled();
  });

  it('deletes an existing admin and audits it', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(makeAdmin());
    mockPrisma.platformAdmin.delete.mockResolvedValue(makeAdmin());

    await service.removeAdmin(TARGET_ID, ACTOR_ID);

    expect(mockPrisma.platformAdmin.delete).toHaveBeenCalledWith({
      where: { clerkUserId: TARGET_ID },
    });
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.roster.delete' }),
    );
  });

  it('surfaces env-bootstrap admins (read-only) in the roster', async () => {
    mockAdminAuth.envAdminIds.mockReturnValue(['user_env_super']);
    mockPrisma.platformAdmin.findMany.mockResolvedValue([makeAdmin()]);

    const result = await service.listAdmins();

    expect(result).toHaveLength(2);
    expect(result.find((a) => a.source === 'env')).toMatchObject({
      id: null,
      clerkUserId: 'user_env_super',
      role: PlatformAdminRole.SUPER_ADMIN,
    });
    expect(result.find((a) => a.source === 'db')?.clerkUserId).toBe(TARGET_ID);
  });

  it('rejects creating a DB row for an env-bootstrap admin', async () => {
    mockAdminAuth.isEnvAdmin.mockReturnValue(true);

    await expect(
      service.createAdmin(ACTOR_ID, {
        clerkUserId: 'user_env_super',
        role: PlatformAdminRole.SUPPORT,
      }),
    ).rejects.toThrow(ConflictException);
    expect(mockPrisma.platformAdmin.create).not.toHaveBeenCalled();
  });

  it('refuses to delete the last super admin', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(
      makeAdmin({ role: PlatformAdminRole.SUPER_ADMIN }),
    );
    mockPrisma.platformAdmin.count.mockResolvedValue(0);

    await expect(service.removeAdmin(TARGET_ID, ACTOR_ID)).rejects.toThrow(
      BadRequestException,
    );
    expect(mockPrisma.platformAdmin.delete).not.toHaveBeenCalled();
  });

  it('allows deleting a super admin when another remains', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(
      makeAdmin({ role: PlatformAdminRole.SUPER_ADMIN }),
    );
    mockPrisma.platformAdmin.count.mockResolvedValue(1);
    mockPrisma.platformAdmin.delete.mockResolvedValue(
      makeAdmin({ role: PlatformAdminRole.SUPER_ADMIN }),
    );

    await expect(
      service.removeAdmin(TARGET_ID, ACTOR_ID),
    ).resolves.toBeUndefined();
    expect(mockPrisma.platformAdmin.delete).toHaveBeenCalled();
  });

  it('refuses to demote the last super admin', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(
      makeAdmin({ role: PlatformAdminRole.SUPER_ADMIN }),
    );
    mockPrisma.platformAdmin.count.mockResolvedValue(0);

    await expect(
      service.updateAdmin(TARGET_ID, ACTOR_ID, {
        role: PlatformAdminRole.SUPPORT,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.platformAdmin.update).not.toHaveBeenCalled();
  });

  it('allows demoting a super admin when ADMIN_USER_IDS is set', async () => {
    mockAdminAuth.envAdminIds.mockReturnValue(['user_env']);
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(
      makeAdmin({ role: PlatformAdminRole.SUPER_ADMIN }),
    );
    mockPrisma.platformAdmin.update.mockResolvedValue(makeAdmin());

    await service.updateAdmin(TARGET_ID, ACTOR_ID, {
      role: PlatformAdminRole.SUPPORT,
    });
    expect(mockPrisma.platformAdmin.update).toHaveBeenCalled();
  });

  it('searches users with counts and credit balances', async () => {
    const user = {
      id: 'user_1',
      email: 'candidate@example.com',
      role: UserRole.CANDIDATE,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
      anonymizedAt: null,
      creditAccount: { balance: 42 },
      _count: { interviews: 3, jobPostings: 0 },
    };
    mockPrisma.user.count.mockResolvedValue(1);
    mockPrisma.user.findMany.mockResolvedValue([user]);

    const result = await service.listUsers({ search: 'candidate' });

    expect(result.rows[0]).toMatchObject({
      id: 'user_1',
      creditBalance: 42,
      interviewCount: 3,
    });
    expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { id: { contains: 'candidate', mode: 'insensitive' } },
            { email: { contains: 'candidate', mode: 'insensitive' } },
          ],
        },
      }),
    );
  });

  it('adjusts credits positively through CreditsService.grant and audits', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user_1',
      email: 'candidate@example.com',
      role: UserRole.CANDIDATE,
    });
    mockCredits.grant.mockResolvedValue(75);

    const result = await service.adjustUserCredits('user_1', ACTOR_ID, {
      amount: 25,
      note: 'Beta compensation',
    });

    expect(result).toEqual({ userId: 'user_1', balance: 75 });
    expect(mockCredits.grant).toHaveBeenCalledWith(
      'user_1',
      25,
      expect.objectContaining({
        reason: 'ADMIN_ADJUSTMENT',
        metadata: { note: 'Beta compensation', actorUserId: ACTOR_ID },
      }),
    );
    expect(mockAudit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.credits.adjust' }),
    );
  });

  it('adjusts credits negatively through CreditsService.spend', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user_1',
      email: 'candidate@example.com',
      role: UserRole.CANDIDATE,
    });
    mockCredits.spend.mockResolvedValue(30);

    await service.adjustUserCredits('user_1', ACTOR_ID, { amount: -10 });

    expect(mockCredits.spend).toHaveBeenCalledWith(
      'user_1',
      10,
      expect.objectContaining({ reason: 'ADMIN_ADJUSTMENT' }),
    );
  });

  it('lists organizations from membership/settings/job snapshots', async () => {
    mockPrisma.orgMember.findMany.mockResolvedValue([
      { clerkOrgId: 'org_1', role: 'org:admin' },
      { clerkOrgId: 'org_1', role: 'org:member' },
      { clerkOrgId: 'org_2', role: 'org:member' },
    ]);
    mockPrisma.recruiterOrgSettings.findMany.mockResolvedValue([
      {
        clerkOrgId: 'org_1',
        retentionDays: 365,
        transcriptVisibility: 'RECRUITERS',
        exportEnabled: true,
        requireScorecard: false,
        seatLimit: 5,
        updatedByUserId: null,
        createdAt: FIXED_DATE,
        updatedAt: FIXED_DATE,
      },
    ]);
    mockPrisma.jobPosting.groupBy.mockResolvedValue([
      { clerkOrgId: 'org_1', _count: { id: 4 } },
    ] as never);

    const result = await service.listOrganizations();

    expect(result[0]).toMatchObject({
      clerkOrgId: 'org_1',
      memberCount: 2,
      orgAdminCount: 1,
      jobPostingCount: 4,
      seatLimit: 5,
    });
  });

  it('lists platform-wide audit without tenant scoping', async () => {
    mockPrisma.auditLog.count.mockResolvedValue(1);
    mockPrisma.auditLog.findMany.mockResolvedValue([
      {
        id: 'audit_1',
        clerkOrgId: 'org_1',
        actorUserId: ACTOR_ID,
        action: 'admin.credits.adjust',
        targetType: 'User',
        targetId: 'user_1',
        metadata: null,
        createdAt: FIXED_DATE,
      },
    ] as never);

    const result = await service.listPlatformAudit({ search: 'credits' });

    expect(result.total).toBe(1);
    expect(result.rows[0]).toMatchObject({ action: 'admin.credits.adjust' });
    expect(
      JSON.stringify(mockPrisma.auditLog.findMany.mock.calls[0]?.[0]),
    ).toContain('"contains":"credits"');
  });
});
