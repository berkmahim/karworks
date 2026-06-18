import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PlatformAdminRole, PlatformAdminStatus, Prisma } from '@prisma/client';
import { mock, mockDeep, mockReset, DeepMockProxy } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreditsService } from '../credits/credits.service';
import { CouponsService } from './coupons.service';
import { type PlatformAdminActor } from '../admin/admin-actor';

const USER = 'user_1';
const ADMIN = 'user_admin';
const adminActor: PlatformAdminActor = {
  adminId: 'adm_1',
  email: 'admin@karworks.ai',
  clerkUserId: ADMIN,
  role: PlatformAdminRole.SUPER_ADMIN,
  status: PlatformAdminStatus.ACTIVE,
  source: 'db',
};

const coupon = (over: Partial<Record<string, unknown>> = {}) => ({
  id: 'c1',
  code: 'WELCOME50',
  credits: 50,
  maxRedemptions: null,
  redemptionCount: 0,
  expiresAt: null,
  active: true,
  note: null,
  createdBy: ADMIN,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});

const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: '5',
  });

describe('CouponsService', () => {
  let service: CouponsService;
  let prisma: DeepMockProxy<PrismaService>;
  const credits = mock<CreditsService>();
  const audit = mock<AuditService>();

  beforeEach(async () => {
    prisma = mockDeep<PrismaService>();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        CouponsService,
        { provide: PrismaService, useValue: prisma },
        { provide: CreditsService, useValue: credits },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    service = moduleRef.get(CouponsService);
    (prisma.$transaction as unknown as jest.Mock).mockImplementation(
      (cb: (tx: typeof prisma) => unknown) => cb(prisma),
    );
  });

  afterEach(() => {
    mockReset(prisma);
    mockReset(credits);
    mockReset(audit);
  });

  describe('redeem', () => {
    it('claims, records the redemption, and grants credits', async () => {
      credits.getOrCreateAccount.mockResolvedValue({} as never);
      (prisma.$executeRaw as unknown as jest.Mock).mockResolvedValue(1);
      prisma.coupon.findUniqueOrThrow.mockResolvedValue(coupon() as never);
      prisma.couponRedemption.create.mockResolvedValue({} as never);
      credits.grant.mockResolvedValue(90);

      await expect(service.redeem(USER, ' welcome50 ')).resolves.toEqual({
        creditsGranted: 50,
        balance: 90,
      });
      expect(credits.grant).toHaveBeenCalledWith(
        USER,
        50,
        expect.objectContaining({ referenceType: 'coupon', referenceId: 'c1' }),
        prisma,
      );
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'coupon.redeem' }),
      );
    });

    it('reports a generic error for a missing/expired/exhausted code', async () => {
      credits.getOrCreateAccount.mockResolvedValue({} as never);
      (prisma.$executeRaw as unknown as jest.Mock).mockResolvedValue(0);

      await expect(service.redeem(USER, 'NOPE')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(credits.grant).not.toHaveBeenCalled();
    });

    it('rejects a second redemption by the same user', async () => {
      credits.getOrCreateAccount.mockResolvedValue({} as never);
      (prisma.$executeRaw as unknown as jest.Mock).mockResolvedValue(1);
      prisma.coupon.findUniqueOrThrow.mockResolvedValue(coupon() as never);
      prisma.couponRedemption.create.mockRejectedValue(p2002());

      await expect(service.redeem(USER, 'WELCOME50')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(credits.grant).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('mints with an explicit code', async () => {
      prisma.coupon.create.mockResolvedValue(
        coupon({ code: 'LAUNCH' }) as never,
      );

      const result = await service.create(adminActor, {
        code: 'launch',
        credits: 50,
      });

      expect(result.code).toBe('LAUNCH');
      expect(prisma.coupon.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ createdBy: adminActor.adminId }),
        }),
      );
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorAdminId: adminActor.adminId,
          actorEmail: adminActor.email,
          action: 'coupon.create',
        }),
      );
    });

    it('auto-generates a high-entropy code when none is given', async () => {
      prisma.coupon.create.mockResolvedValue(
        coupon({ code: 'ABCDEFGH2345' }) as never,
      );

      const result = await service.create(adminActor, { credits: 25 });

      const created = (prisma.coupon.create as unknown as jest.Mock).mock
        .calls[0][0].data.code as string;
      expect(created).toMatch(/^[A-Z2-9]{12}$/);
      expect(result.credits).toBe(50);
    });

    it('rejects a duplicate explicit code', async () => {
      prisma.coupon.create.mockRejectedValue(p2002());

      await expect(
        service.create(adminActor, { code: 'DUP', credits: 10 }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('update', () => {
    it('updates mutable coupon metadata and audits the admin actor', async () => {
      prisma.coupon.findUnique.mockResolvedValue(coupon() as never);
      prisma.coupon.update.mockResolvedValue(
        coupon({ maxRedemptions: 20, active: false }) as never,
      );

      const result = await service.update(adminActor, 'c1', {
        maxRedemptions: 20,
        active: false,
        note: 'Renewal correction',
      });

      expect(result.maxRedemptions).toBe(20);
      expect(prisma.coupon.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: expect.objectContaining({
          maxRedemptions: 20,
          active: false,
          note: 'Renewal correction',
        }),
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorAdminId: adminActor.adminId,
          action: 'coupon.update',
        }),
      );
    });

    it('rejects lowering max redemptions below existing redemption count', async () => {
      prisma.coupon.findUnique.mockResolvedValue(
        coupon({ redemptionCount: 3 }) as never,
      );

      await expect(
        service.update(adminActor, 'c1', { maxRedemptions: 2 }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.coupon.update).not.toHaveBeenCalled();
    });
  });

  describe('deactivate', () => {
    it('404s an unknown coupon', async () => {
      prisma.coupon.findUnique.mockResolvedValue(null);

      await expect(
        service.deactivate(adminActor, 'missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('deactivates an existing coupon and audits the admin actor', async () => {
      prisma.coupon.findUnique.mockResolvedValue(coupon() as never);
      prisma.coupon.update.mockResolvedValue(
        coupon({ active: false }) as never,
      );

      await service.deactivate(adminActor, 'c1');

      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorAdminId: adminActor.adminId,
          action: 'coupon.deactivate',
        }),
      );
    });
  });
});
