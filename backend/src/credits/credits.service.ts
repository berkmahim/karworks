import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  CreditAccount,
  CreditTransaction,
  CreditTxnReason,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SIGNUP_GRANT_CREDITS } from './credit-costs';
import { InsufficientCreditsException } from './insufficient-credits.exception';

/**
 * Prisma client OR an interactive transaction client. Callers can pass their
 * own `tx` so a charge composes atomically with the work it pays for (e.g.
 * spend + create-interview commit/roll-back together).
 */
type Db = PrismaService | Prisma.TransactionClient;

interface SpendOptions {
  reason?: CreditTxnReason;
  referenceType?: string;
  referenceId?: string;
  /** Dedup key — a repeated key is a no-op (retry / webhook re-delivery safe). */
  idempotencyKey?: string;
  metadata?: Prisma.InputJsonValue;
}

interface GrantOptions {
  reason: CreditTxnReason;
  referenceType?: string;
  referenceId?: string;
  idempotencyKey?: string;
  metadata?: Prisma.InputJsonValue;
}

/**
 * The credit wallet. An append-only `CreditTransaction` ledger is the source of
 * truth; `CreditAccount.balance` is the cached running total mutated in the
 * same statement/transaction. Spends use a conditional decrement so the balance
 * can never go negative and concurrent spends can't oversell.
 */
@Injectable()
export class CreditsService {
  private readonly logger = new Logger(CreditsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Return the user's wallet, creating it (with the signup grant) on first
   * access. Idempotent + race-safe: a concurrent first-access loser catches the
   * unique violation and reads the winner's row.
   */
  async getOrCreateAccount(userId: string): Promise<CreditAccount> {
    const existing = await this.prisma.creditAccount.findUnique({
      where: { userId },
    });
    if (existing) return existing;

    try {
      return await this.prisma.$transaction((tx) =>
        this.createAccountWithGrant(tx, userId),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const account = await this.prisma.creditAccount.findUnique({
          where: { userId },
        });
        if (account) return account;
      }
      throw error;
    }
  }

  async getBalance(userId: string): Promise<number> {
    const account = await this.getOrCreateAccount(userId);
    return account.balance;
  }

  /**
   * Deduct `amount` credits. Throws InsufficientCreditsException (402) when the
   * balance is too low. Pass `tx` to bind the charge to the caller's
   * transaction so a downstream failure refunds it automatically.
   */
  async spend(
    userId: string,
    amount: number,
    options: SpendOptions = {},
    tx?: Prisma.TransactionClient,
  ): Promise<number> {
    await this.getOrCreateAccount(userId);
    // The conditional decrement, the read-back, and the ledger write must be
    // atomic. `updateMany` can't return the new balance, so we read it back —
    // and only a transaction stops that read from seeing another spend's
    // interleaved decrement, which would persist a wrong `balanceAfter`. A
    // caller-supplied `tx` already is that boundary; otherwise open our own.
    if (tx) return this.spendWithin(tx, userId, amount, options);
    return this.prisma.$transaction((t) =>
      this.spendWithin(t, userId, amount, options),
    );
  }

  private async spendWithin(
    db: Prisma.TransactionClient,
    userId: string,
    amount: number,
    options: SpendOptions,
  ): Promise<number> {
    if (options.idempotencyKey) {
      const dup = await db.creditTransaction.findUnique({
        where: { idempotencyKey: options.idempotencyKey },
      });
      if (dup) {
        const account = await db.creditAccount.findUniqueOrThrow({
          where: { userId },
        });
        return account.balance;
      }
    }

    // Atomic guard: only decrements when the balance covers the cost. The
    // matched row stays locked for the rest of this transaction, so the
    // read-back below reflects exactly this spend's resulting balance.
    const result = await db.creditAccount.updateMany({
      where: { userId, balance: { gte: amount } },
      data: { balance: { decrement: amount } },
    });
    if (result.count === 0) {
      const account = await db.creditAccount.findUnique({ where: { userId } });
      throw new InsufficientCreditsException(amount, account?.balance ?? 0);
    }

    const account = await db.creditAccount.findUniqueOrThrow({
      where: { userId },
    });
    await db.creditTransaction.create({
      data: {
        accountId: account.id,
        amount: -amount,
        reason: options.reason ?? CreditTxnReason.ACTION_SPEND,
        balanceAfter: account.balance,
        referenceType: options.referenceType ?? null,
        referenceId: options.referenceId ?? null,
        idempotencyKey: options.idempotencyKey ?? null,
        metadata: options.metadata ?? Prisma.JsonNull,
      },
    });
    return account.balance;
  }

  /**
   * Add `amount` credits. The single entry point for the signup grant, coupon
   * redemptions, and (later) Stripe purchases. Idempotent when `idempotencyKey`
   * is supplied.
   */
  async grant(
    userId: string,
    amount: number,
    options: GrantOptions,
    tx?: Prisma.TransactionClient,
  ): Promise<number> {
    await this.getOrCreateAccount(userId);
    const db: Db = tx ?? this.prisma;

    if (options.idempotencyKey) {
      const dup = await db.creditTransaction.findUnique({
        where: { idempotencyKey: options.idempotencyKey },
      });
      if (dup) {
        const account = await db.creditAccount.findUniqueOrThrow({
          where: { userId },
        });
        return account.balance;
      }
    }

    const account = await db.creditAccount.update({
      where: { userId },
      data: { balance: { increment: amount } },
    });
    await db.creditTransaction.create({
      data: {
        accountId: account.id,
        amount,
        reason: options.reason,
        balanceAfter: account.balance,
        referenceType: options.referenceType ?? null,
        referenceId: options.referenceId ?? null,
        idempotencyKey: options.idempotencyKey ?? null,
        metadata: options.metadata ?? Prisma.JsonNull,
      },
    });
    return account.balance;
  }

  /** Newest-first ledger page for the billing UI. */
  async listTransactions(
    userId: string,
    options: { limit?: number; cursor?: string } = {},
  ): Promise<{ items: CreditTransaction[]; nextCursor: string | null }> {
    const account = await this.getOrCreateAccount(userId);
    const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
    const rows = await this.prisma.creditTransaction.findMany({
      where: { accountId: account.id },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    });
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    return {
      items,
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }

  private async createAccountWithGrant(
    db: Prisma.TransactionClient,
    userId: string,
  ): Promise<CreditAccount> {
    await this.ensurePlatformUserExists(db, userId);
    const account = await db.creditAccount.create({
      data: { userId, balance: SIGNUP_GRANT_CREDITS },
    });
    await db.creditTransaction.create({
      data: {
        accountId: account.id,
        amount: SIGNUP_GRANT_CREDITS,
        reason: CreditTxnReason.SIGNUP_GRANT,
        balanceAfter: SIGNUP_GRANT_CREDITS,
        referenceType: 'signup',
      },
    });
    return account;
  }

  private async ensurePlatformUserExists(
    db: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (user) return;

    this.logger.warn(
      `Skipping credit-wallet creation for missing platform user ${userId}`,
    );
    throw new NotFoundException(
      `User with id ${userId} does not exist in the platform database`,
    );
  }
}
