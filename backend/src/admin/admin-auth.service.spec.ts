import { Test, TestingModule } from '@nestjs/testing';
import { PlatformAdminRole, PlatformAdminStatus } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthService } from './admin-auth.service';
import { AdminClerkService } from './admin-clerk.service';

describe('AdminAuthService', () => {
  let service: AdminAuthService;
  const mockPrisma = mockDeep<PrismaService>();
  const mockClerk = {
    primaryVerifiedEmail: jest.fn(),
  };
  const originalAdminIds = process.env.ADMIN_USER_IDS;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminAuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AdminClerkService, useValue: mockClerk },
      ],
    }).compile();

    service = module.get(AdminAuthService);
    mockReset(mockPrisma);
    jest.clearAllMocks();
    process.env.ADMIN_USER_IDS = '';
  });

  afterAll(() => {
    process.env.ADMIN_USER_IDS = originalAdminIds;
  });

  it('treats ADMIN_USER_IDS entries as env SUPER_ADMINs', async () => {
    process.env.ADMIN_USER_IDS = ' user_env , user_other ';

    const result = await service.resolve('user_env');

    expect(result).toEqual({
      adminId: null,
      email: null,
      clerkUserId: 'user_env',
      role: PlatformAdminRole.SUPER_ADMIN,
      status: PlatformAdminStatus.ACTIVE,
      source: 'env',
    });
    expect(mockPrisma.platformAdmin.findUnique).not.toHaveBeenCalled();
  });

  it('resolves active database-backed admins by Clerk user id', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue({
      id: 'adm_1',
      email: 'support@karworks.ai',
      clerkUserId: 'user_support',
      role: PlatformAdminRole.SUPPORT,
      status: PlatformAdminStatus.ACTIVE,
    } as never);

    const result = await service.resolve('user_support');

    expect(result).toEqual({
      adminId: 'adm_1',
      email: 'support@karworks.ai',
      clerkUserId: 'user_support',
      role: PlatformAdminRole.SUPPORT,
      status: PlatformAdminStatus.ACTIVE,
      source: 'db',
    });
    expect(mockPrisma.platformAdmin.findUnique).toHaveBeenCalledWith({
      where: { clerkUserId: 'user_support' },
      select: {
        id: true,
        email: true,
        clerkUserId: true,
        role: true,
        status: true,
      },
    });
  });

  it('links a verified Clerk login to an invited admin by normalized email', async () => {
    mockPrisma.platformAdmin.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'adm_2',
        email: 'sales@karworks.ai',
        clerkUserId: null,
        role: PlatformAdminRole.SALES,
        status: PlatformAdminStatus.INVITED,
      } as never);
    mockClerk.primaryVerifiedEmail.mockResolvedValue('sales@karworks.ai');
    mockPrisma.platformAdmin.update.mockResolvedValue({
      id: 'adm_2',
      email: 'sales@karworks.ai',
      clerkUserId: 'user_sales',
      role: PlatformAdminRole.SALES,
      status: PlatformAdminStatus.ACTIVE,
    } as never);

    const result = await service.resolve('user_sales');

    expect(result).toMatchObject({
      adminId: 'adm_2',
      clerkUserId: 'user_sales',
      role: PlatformAdminRole.SALES,
      status: PlatformAdminStatus.ACTIVE,
    });
    expect(mockPrisma.platformAdmin.update).toHaveBeenCalledWith({
      where: { id: 'adm_2' },
      data: {
        clerkUserId: 'user_sales',
        status: PlatformAdminStatus.ACTIVE,
        invitationAcceptedAt: expect.any(Date),
      },
      select: {
        id: true,
        email: true,
        clerkUserId: true,
        role: true,
        status: true,
      },
    });
  });

  it('returns null for suspended admins', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue({
      id: 'adm_1',
      email: 'support@karworks.ai',
      clerkUserId: 'user_support',
      role: PlatformAdminRole.SUPPORT,
      status: PlatformAdminStatus.SUSPENDED,
    } as never);

    await expect(service.resolve('user_support')).resolves.toBeNull();
  });

  it('returns null for non-admin callers', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(null);
    mockClerk.primaryVerifiedEmail.mockResolvedValue(null);

    await expect(service.resolve('user_candidate')).resolves.toBeNull();
  });
});
