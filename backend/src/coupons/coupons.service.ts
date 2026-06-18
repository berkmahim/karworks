import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Coupon, CreditTxnReason, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreditsService } from '../credits/credits.service';
import {
  CouponResponseDto,
  CreateCouponDto,
  RedeemResultDto,
  UpdateCouponDto,
} from './dto/coupon.dto';
import {
  adminAuditActor,
  adminReferenceId,
  type PlatformAdminActor,
} from '../admin/admin-actor';

// base32 without ambiguous chars (no 0/O/1/I). 32 divides 256 evenly ⇒ no
// modulo bias when mapping random bytes.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const GENERATED_CODE_LENGTH = 12;
const PLATFORM_TENANT = 'platform';

/**
 * Coupon redemption + admin minting. Security is the point — see `redeem`:
 *  - atomic conditional claim (raw SQL, column-vs-column cap check) → no
 *    over-redemption race,
 *  - `@@unique([couponId,userId])` → no double-redemption race,
 *  - generic errors for every non-user-specific failure → no validity oracle,
 *  - high-entropy generated codes → unguessable,
 *  - whole flow in one transaction → no partial/double grant.
 * The redeem endpoint is additionally hard rate-limited at the controller.
 */
@Injectable()
export class CouponsService {
  private readonly logger = new Logger(CouponsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
    private readonly audit: AuditService,
  ) {}

  async redeem(userId: string, rawCode: string): Promise<RedeemResultDto> {
    const code = this.normalize(rawCode);
    // Ensure the wallet exists before the redemption transaction so the grant's
    // lazy account-create never nests inside it.
    await this.credits.getOrCreateAccount(userId);

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Atomic claim. Raw SQL because Prisma's `where` can't compare two
      //    columns (redemptionCount < maxRedemptions). 0 rows ⇒ the code is
      //    missing, inactive, expired, or exhausted — all reported generically.
      const claimed = await tx.$executeRaw`
        UPDATE "Coupon"
        SET "redemptionCount" = "redemptionCount" + 1, "updatedAt" = now()
        WHERE "code" = ${code}
          AND "active" = true
          AND ("expiresAt" IS NULL OR "expiresAt" > now())
          AND ("maxRedemptions" IS NULL OR "redemptionCount" < "maxRedemptions")
      `;
      if (claimed === 0) {
        throw new BadRequestException('This coupon code is not valid.');
      }

      const coupon = await tx.coupon.findUniqueOrThrow({ where: { code } });

      // 2. One redemption per user — the composite unique is the guard. A
      //    second redeem throws P2002, which rolls back the step-1 increment.
      try {
        await tx.couponRedemption.create({
          data: { couponId: coupon.id, userId, creditsGranted: coupon.credits },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException('You have already redeemed this coupon.');
        }
        throw error;
      }

      // 3. Grant credits inside the same transaction.
      const balance = await this.credits.grant(
        userId,
        coupon.credits,
        {
          reason: CreditTxnReason.COUPON_REDEMPTION,
          referenceType: 'coupon',
          referenceId: coupon.id,
          idempotencyKey: `coupon:${coupon.id}:${userId}`,
        },
        tx,
      );
      return { creditsGranted: coupon.credits, balance };
    });

    void this.audit.record({
      clerkOrgId: userId,
      actorUserId: userId,
      action: 'coupon.redeem',
      targetType: 'Coupon',
      targetId: code,
      metadata: { creditsGranted: result.creditsGranted },
    });
    return result;
  }

  async create(
    actor: PlatformAdminActor,
    dto: CreateCouponDto,
  ): Promise<CouponResponseDto> {
    const data = (code: string): Prisma.CouponCreateInput => ({
      code,
      credits: dto.credits,
      maxRedemptions: dto.maxRedemptions ?? null,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      note: dto.note ?? null,
      createdBy: adminReferenceId(actor),
    });

    let coupon: Coupon;
    if (dto.code) {
      const code = this.normalize(dto.code);
      try {
        coupon = await this.prisma.coupon.create({ data: data(code) });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException(
            'A coupon with that code already exists.',
          );
        }
        throw error;
      }
    } else {
      coupon = await this.createWithGeneratedCode(data);
    }

    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'coupon.create',
      targetType: 'Coupon',
      targetId: coupon.id,
      metadata: { code: coupon.code, credits: coupon.credits },
    });
    return this.toDto(coupon);
  }

  async list(): Promise<CouponResponseDto[]> {
    const coupons = await this.prisma.coupon.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return coupons.map((coupon) => this.toDto(coupon));
  }

  async deactivate(
    actor: PlatformAdminActor,
    id: string,
  ): Promise<CouponResponseDto> {
    const existing = await this.prisma.coupon.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Coupon not found');
    }
    const coupon = await this.prisma.coupon.update({
      where: { id },
      data: { active: false },
    });
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'coupon.deactivate',
      targetType: 'Coupon',
      targetId: id,
    });
    return this.toDto(coupon);
  }

  async update(
    actor: PlatformAdminActor,
    id: string,
    dto: UpdateCouponDto,
  ): Promise<CouponResponseDto> {
    const existing = await this.prisma.coupon.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Coupon not found');
    }
    if (
      dto.maxRedemptions !== undefined &&
      dto.maxRedemptions < existing.redemptionCount
    ) {
      throw new BadRequestException(
        'maxRedemptions cannot be lower than the current redemption count',
      );
    }
    const coupon = await this.prisma.coupon.update({
      where: { id },
      data: {
        ...(dto.maxRedemptions !== undefined
          ? { maxRedemptions: dto.maxRedemptions }
          : {}),
        ...(dto.expiresAt !== undefined
          ? { expiresAt: new Date(dto.expiresAt) }
          : {}),
        ...(dto.note !== undefined ? { note: dto.note.trim() || null } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
      },
    });
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'coupon.update',
      targetType: 'Coupon',
      targetId: id,
      metadata: {
        maxRedemptions: coupon.maxRedemptions,
        expiresAt: coupon.expiresAt?.toISOString() ?? null,
        active: coupon.active,
      },
    });
    return this.toDto(coupon);
  }

  private async createWithGeneratedCode(
    data: (code: string) => Prisma.CouponCreateInput,
  ): Promise<Coupon> {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return await this.prisma.coupon.create({
          data: data(this.generateCode()),
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          continue; // astronomically rare collision — try a fresh code
        }
        throw error;
      }
    }
    throw new Error('Could not generate a unique coupon code');
  }

  private generateCode(): string {
    const bytes = randomBytes(GENERATED_CODE_LENGTH);
    let code = '';
    for (let i = 0; i < GENERATED_CODE_LENGTH; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    return code;
  }

  private normalize(code: string): string {
    return code.trim().toUpperCase();
  }

  private toDto(coupon: Coupon): CouponResponseDto {
    return {
      id: coupon.id,
      code: coupon.code,
      credits: coupon.credits,
      maxRedemptions: coupon.maxRedemptions,
      redemptionCount: coupon.redemptionCount,
      expiresAt: coupon.expiresAt,
      active: coupon.active,
      note: coupon.note,
      createdAt: coupon.createdAt,
    };
  }
}
