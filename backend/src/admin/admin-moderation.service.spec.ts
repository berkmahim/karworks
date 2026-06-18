import { NotFoundException } from '@nestjs/common';
import { PlatformAdminRole, PlatformAdminStatus } from '@prisma/client';
import { DeepMockProxy, mockDeep, mockReset } from 'jest-mock-extended';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { type PlatformAdminActor } from './admin-actor';
import { AdminModerationService } from './admin-moderation.service';

describe('AdminModerationService', () => {
  let service: AdminModerationService;
  let prisma: DeepMockProxy<PrismaService>;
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
    service = new AdminModerationService(
      prisma,
      audit as unknown as AuditService,
    );
  });

  afterEach(() => {
    mockReset(prisma);
    audit.record.mockClear();
  });

  it('throws NotFound when the interview does not exist', async () => {
    prisma.interview.findUnique.mockResolvedValue(null);

    await expect(
      service.setFlag('missing', true, 'reason', actor),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.interview.update).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('flags an interview, persists the reason, and audits the action', async () => {
    prisma.interview.findUnique.mockResolvedValue({ id: 'iv1' } as never);
    prisma.interview.update.mockResolvedValue({
      id: 'iv1',
      flagged: true,
      flagReason: 'multiple faces',
    } as never);

    const result = await service.setFlag('iv1', true, 'multiple faces', actor);

    expect(prisma.interview.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'iv1' },
        data: { flagged: true, flagReason: 'multiple faces' },
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'admin.moderation.flag',
        targetType: 'Interview',
        targetId: 'iv1',
        actorUserId: `admin:${actor.adminId}`,
        actorAdminId: actor.adminId,
        actorEmail: actor.email,
      }),
    );
    expect(result).toEqual({
      id: 'iv1',
      flagged: true,
      flagReason: 'multiple faces',
    });
  });

  it('clears the reason when unflagging and audits an unflag action', async () => {
    prisma.interview.findUnique.mockResolvedValue({ id: 'iv1' } as never);
    prisma.interview.update.mockResolvedValue({
      id: 'iv1',
      flagged: false,
      flagReason: null,
    } as never);

    await service.setFlag('iv1', false, 'ignored when unflagging', actor);

    expect(prisma.interview.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { flagged: false, flagReason: null },
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.moderation.unflag' }),
    );
  });
});
