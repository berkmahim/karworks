import { Test, TestingModule } from '@nestjs/testing';
import { PlatformAdminRole } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { AdminAuthService } from './admin-auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AdminAuthService', () => {
  let service: AdminAuthService;
  const mockPrisma = mockDeep<PrismaService>();
  const originalAdminIds = process.env.ADMIN_USER_IDS;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminAuthService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get(AdminAuthService);
    mockReset(mockPrisma);
    process.env.ADMIN_USER_IDS = '';
  });

  afterAll(() => {
    process.env.ADMIN_USER_IDS = originalAdminIds;
  });

  it('treats ADMIN_USER_IDS entries as env SUPER_ADMINs', async () => {
    process.env.ADMIN_USER_IDS = ' user_env , user_other ';

    const result = await service.resolve('user_env');

    expect(result).toEqual({
      role: PlatformAdminRole.SUPER_ADMIN,
      source: 'env',
    });
    expect(mockPrisma.platformAdmin.findUnique).not.toHaveBeenCalled();
  });

  it('resolves database-backed admins when not in the env list', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue({
      role: PlatformAdminRole.SUPPORT,
    });

    const result = await service.resolve('user_support');

    expect(result).toEqual({
      role: PlatformAdminRole.SUPPORT,
      source: 'db',
    });
    expect(mockPrisma.platformAdmin.findUnique).toHaveBeenCalledWith({
      where: { clerkUserId: 'user_support' },
      select: { role: true },
    });
  });

  it('returns null for non-admin callers', async () => {
    mockPrisma.platformAdmin.findUnique.mockResolvedValue(null);

    await expect(service.resolve('user_candidate')).resolves.toBeNull();
  });
});
