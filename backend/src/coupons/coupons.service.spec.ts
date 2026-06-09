import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { mock, mockDeep, mockReset, DeepMockProxy } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreditsService } from '../credits/credits.service';
import { CouponsService } from './coupons.service';

const USER = 'user_1';
const ADMIN = 'user_admin';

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

      const result = await service.create(ADMIN, {
        code: 'launch',
        credits: 50,
      });

      expect(result.code).toBe('LAUNCH');
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'coupon.create' }),
      );
    });

    it('auto-generates a high-entropy code when none is given', async () => {
      prisma.coupon.create.mockResolvedValue(
        coupon({ code: 'ABCDEFGH2345' }) as never,
      );

      const result = await service.create(ADMIN, { credits: 25 });

      const created = (prisma.coupon.create as unknown as jest.Mock).mock
        .calls[0][0].data.code as string;
      expect(created).toMatch(/^[A-Z2-9]{12}$/);
      expect(result.credits).toBe(50);
    });

    it('rejects a duplicate explicit code', async () => {
      prisma.coupon.create.mockRejectedValue(p2002());

      await expect(
        service.create(ADMIN, { code: 'DUP', credits: 10 }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('deactivate', () => {
    it('404s an unknown coupon', async () => {
      prisma.coupon.findUnique.mockResolvedValue(null);

      await expect(service.deactivate(ADMIN, 'missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
