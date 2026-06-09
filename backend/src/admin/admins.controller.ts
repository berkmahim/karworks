import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
import { Throttle } from '@nestjs/throttler';
import { PlatformAdminRole } from '@prisma/client';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { AdminRoles } from '../common/guards/admin-roles.decorator';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { AdminService } from './admin.service';
import {
  CreatePlatformAdminDto,
  PlatformAdminResponseDto,
  UpdatePlatformAdminDto,
} from './dto/platform-admin.dto';

@ApiTags('platform-admin-roster')
@ApiBearerAuth('clerk-jwt')
@Throttle({ default: { limit: 30, ttl: 60_000 } })
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/admins')
export class AdminsController {
  constructor(private readonly admin: AdminService) {}

  @Get()
  @ApiOperation({ summary: 'List platform admins' })
  @ApiResponse({ status: 200, type: [PlatformAdminResponseDto] })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  list(): Promise<PlatformAdminResponseDto[]> {
    return this.admin.listAdmins();
  }

  @Post()
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Grant platform-admin access' })
  @ApiResponse({ status: 201, type: PlatformAdminResponseDto })
  @ApiResponse({ status: 403, description: 'SUPER_ADMIN role required' })
  @ApiResponse({ status: 409, description: 'Clerk user is already an admin' })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreatePlatformAdminDto,
  ): Promise<PlatformAdminResponseDto> {
    return this.admin.createAdmin(req.auth.sub, dto);
  }

  @Patch(':clerkUserId')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update a platform admin role or roster email' })
  @ApiParam({ name: 'clerkUserId', description: 'Clerk user id' })
  @ApiResponse({ status: 200, type: PlatformAdminResponseDto })
  @ApiResponse({ status: 403, description: 'SUPER_ADMIN role required' })
  @ApiResponse({ status: 404, description: 'Platform admin not found' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('clerkUserId') clerkUserId: string,
    @Body() dto: UpdatePlatformAdminDto,
  ): Promise<PlatformAdminResponseDto> {
    return this.admin.updateAdmin(clerkUserId, req.auth.sub, dto);
  }

  @Delete(':clerkUserId')
  @HttpCode(204)
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Remove a database-backed platform admin' })
  @ApiParam({ name: 'clerkUserId', description: 'Clerk user id' })
  @ApiResponse({ status: 204, description: 'Removed' })
  @ApiResponse({ status: 403, description: 'SUPER_ADMIN role required' })
  @ApiResponse({ status: 404, description: 'Platform admin not found' })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('clerkUserId') clerkUserId: string,
  ): Promise<void> {
    await this.admin.removeAdmin(clerkUserId, req.auth.sub);
  }
}
