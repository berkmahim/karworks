import { Test, TestingModule } from '@nestjs/testing';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { OrgMembersService } from './org-members.service';
import { PrismaService } from '../prisma/prisma.service';

const prisma = mockDeep<PrismaService>();

describe('OrgMembersService', () => {
  let service: OrgMembersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrgMembersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(OrgMembersService);
  });

  afterEach(() => mockReset(prisma));

  it('upserts Clerk membership snapshots by organization and user', async () => {
    prisma.orgMember.upsert.mockResolvedValue({
      clerkOrgId: 'org_1',
      clerkUserId: 'user_1',
      role: 'org:admin',
      email: 'admin@example.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.upsertMembership({
      clerkOrgId: 'org_1',
      clerkUserId: 'user_1',
      role: 'org:admin',
      email: 'admin@example.com',
    });

    expect(prisma.orgMember.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          clerkOrgId_clerkUserId: {
            clerkOrgId: 'org_1',
            clerkUserId: 'user_1',
          },
        },
      }),
    );
  });

  it('removes one membership snapshot idempotently', async () => {
    prisma.orgMember.deleteMany.mockResolvedValue({ count: 1 });

    await service.removeMembership('org_1', 'user_1');

    expect(prisma.orgMember.deleteMany).toHaveBeenCalledWith({
      where: { clerkOrgId: 'org_1', clerkUserId: 'user_1' },
    });
  });

  it('counts members for soft seat tracking', async () => {
    prisma.orgMember.count.mockResolvedValue(7);

    await expect(service.countForOrg('org_1')).resolves.toBe(7);
    expect(prisma.orgMember.count).toHaveBeenCalledWith({
      where: { clerkOrgId: 'org_1' },
    });
  });
});
