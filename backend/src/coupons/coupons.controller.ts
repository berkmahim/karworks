import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { CouponsService } from './coupons.service';
import { RedeemCouponDto, RedeemResultDto } from './dto/coupon.dto';

/**
 * Candidate/recruiter-facing coupon redemption. Hard rate-limited (5/min/IP on
 * top of the global cap) to make brute-forcing codes impractical.
 */
@ApiTags('coupons')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('coupons')
export class CouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @Post('redeem')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Redeem a coupon code for credits',
    description:
      'Grants the coupon credits to the caller. Returns a generic error for any ' +
      'invalid/expired/exhausted code (no validity oracle); a second redemption ' +
      'by the same user is reported distinctly.',
  })
  @ApiResponse({ status: 201, type: RedeemResultDto })
  @ApiResponse({ status: 400, description: 'Coupon code is not valid' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 409,
    description: 'Coupon already redeemed by this user',
  })
  @ApiResponse({ status: 429, description: 'Too many redemption attempts' })
  redeem(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RedeemCouponDto,
  ): Promise<RedeemResultDto> {
    return this.coupons.redeem(req.auth.sub, dto.code);
  }
}
