import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { PlatformAdminRole } from '@prisma/client';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { AdminRoles } from '../common/guards/admin-roles.decorator';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { CouponsService } from './coupons.service';
import {
  CouponResponseDto,
  CreateCouponDto,
  UpdateCouponDto,
} from './dto/coupon.dto';

/**
 * Platform-admin coupon management. Read access is available to any platform
 * admin; minting and deactivation require SUPER_ADMIN.
 */
@ApiTags('admin-coupons')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/coupons')
export class AdminCouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @Post()
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({
    summary: 'Mint a coupon',
    description:
      'Creates a coupon. Omit `code` to auto-generate a high-entropy one.',
  })
  @ApiResponse({ status: 201, type: CouponResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  @ApiResponse({ status: 409, description: 'Coupon code already exists' })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateCouponDto,
  ): Promise<CouponResponseDto> {
    return this.coupons.create(req.admin!, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all coupons (newest first)' })
  @ApiResponse({ status: 200, type: [CouponResponseDto] })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  list(): Promise<CouponResponseDto[]> {
    return this.coupons.list();
  }

  @Delete(':id')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({
    summary: 'Deactivate a coupon',
    description: 'Soft-disables the coupon (it can no longer be redeemed).',
  })
  @ApiParam({ name: 'id', description: 'Coupon UUID' })
  @ApiResponse({ status: 200, type: CouponResponseDto })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  @ApiResponse({ status: 404, description: 'Coupon not found' })
  deactivate(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<CouponResponseDto> {
    return this.coupons.deactivate(req.admin!, id);
  }

  @Patch(':id')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update coupon metadata or activation state' })
  @ApiParam({ name: 'id', description: 'Coupon UUID' })
  @ApiResponse({ status: 200, type: CouponResponseDto })
  @ApiResponse({ status: 403, description: 'SUPER_ADMIN role required' })
  @ApiResponse({ status: 404, description: 'Coupon not found' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateCouponDto,
  ): Promise<CouponResponseDto> {
    return this.coupons.update(req.admin!, id, dto);
  }
}
