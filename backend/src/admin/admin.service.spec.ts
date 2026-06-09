import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  InterviewStatus,
  PlatformAdmin,
  PlatformAdminRole,
  UserRole,
} from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { AdminService } from './admin.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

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

  beforeEach(() => {
    mockReset(mockPrisma);
    jest.clearAllMocks();
    service = new AdminService(
      mockPrisma,
      mockAudit as unknown as AuditService,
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
});
