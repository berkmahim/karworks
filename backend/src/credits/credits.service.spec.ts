import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CreditTxnReason } from '@prisma/client';
import { mockDeep, mockReset, DeepMockProxy } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService } from './credits.service';
import { InsufficientCreditsException } from './insufficient-credits.exception';
import { SIGNUP_GRANT_CREDITS } from './credit-costs';

const USER = 'user_1';
const account = (balance: number) => ({
  id: 'acct_1',
  userId: USER,
  balance,
  stripeCustomerId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('CreditsService', () => {
  let service: CreditsService;
  let prisma: DeepMockProxy<PrismaService>;

  beforeEach(async () => {
    prisma = mockDeep<PrismaService>();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [CreditsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(CreditsService);
    // Interactive transactions run against the same mock.
    (prisma.$transaction as unknown as jest.Mock).mockImplementation(
      (cb: (tx: typeof prisma) => unknown) => cb(prisma),
    );
    prisma.user.findUnique.mockResolvedValue({ id: USER } as never);
  });

  afterEach(() => mockReset(prisma));

  describe('getOrCreateAccount', () => {
    it('grants the signup bonus on first creation', async () => {
      prisma.creditAccount.findUnique.mockResolvedValue(null);
      prisma.creditAccount.create.mockResolvedValue(
        account(SIGNUP_GRANT_CREDITS) as never,
      );

      const result = await service.getOrCreateAccount(USER);

      expect(result.balance).toBe(SIGNUP_GRANT_CREDITS);
      expect(prisma.creditTransaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            reason: CreditTxnReason.SIGNUP_GRANT,
            amount: SIGNUP_GRANT_CREDITS,
          }),
        }),
      );
    });

    it('returns the existing account without re-granting', async () => {
      prisma.creditAccount.findUnique.mockResolvedValue(account(12) as never);

      const result = await service.getOrCreateAccount(USER);

      expect(result.balance).toBe(12);
      expect(prisma.creditAccount.create).not.toHaveBeenCalled();
    });

    it('throws a controlled 404 instead of creating a wallet for a missing user', async () => {
      prisma.creditAccount.findUnique.mockResolvedValue(null);
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getOrCreateAccount(USER)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.creditAccount.create).not.toHaveBeenCalled();
      expect(prisma.creditTransaction.create).not.toHaveBeenCalled();
    });
  });

  describe('spend', () => {
    it('decrements atomically and writes a negative ledger row', async () => {
      prisma.creditAccount.findUnique.mockResolvedValue(account(50) as never);
      prisma.creditAccount.updateMany.mockResolvedValue({ count: 1 } as never);
      prisma.creditAccount.findUniqueOrThrow.mockResolvedValue(
        account(40) as never,
      );

      const balance = await service.spend(USER, 10, {
        referenceType: 'interview',
      });

      expect(balance).toBe(40);
      expect(prisma.creditAccount.updateMany).toHaveBeenCalledWith({
        where: { userId: USER, balance: { gte: 10 } },
        data: { balance: { decrement: 10 } },
      });
      expect(prisma.creditTransaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ amount: -10 }),
        }),
      );
    });

    it('throws 402 when the balance is too low (no decrement applied)', async () => {
      prisma.creditAccount.findUnique.mockResolvedValue(account(3) as never);
      prisma.creditAccount.updateMany.mockResolvedValue({ count: 0 } as never);

      await expect(service.spend(USER, 10)).rejects.toBeInstanceOf(
        InsufficientCreditsException,
      );
      expect(prisma.creditTransaction.create).not.toHaveBeenCalled();
    });

    it('is idempotent — a repeated key does not double-charge', async () => {
      prisma.creditAccount.findUnique.mockResolvedValue(account(40) as never);
      prisma.creditTransaction.findUnique.mockResolvedValue({
        id: 'txn_existing',
      } as never);
      prisma.creditAccount.findUniqueOrThrow.mockResolvedValue(
        account(40) as never,
      );

      const balance = await service.spend(USER, 10, {
        idempotencyKey: 'dup-1',
      });

      expect(balance).toBe(40);
      expect(prisma.creditAccount.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('grant', () => {
    it('increments the balance and writes a positive ledger row', async () => {
      prisma.creditAccount.findUnique.mockResolvedValue(account(40) as never);
      prisma.creditAccount.update.mockResolvedValue(account(90) as never);

      const balance = await service.grant(USER, 50, {
        reason: CreditTxnReason.COUPON_REDEMPTION,
      });

      expect(balance).toBe(90);
      expect(prisma.creditTransaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            amount: 50,
            reason: CreditTxnReason.COUPON_REDEMPTION,
          }),
        }),
      );
    });
  });
});
