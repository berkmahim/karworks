import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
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
import { UpdateUserRoleDto } from '../users/dto/update-user-role.dto';
import { AdminService } from './admin.service';
import {
  AdminAdjustCreditsDto,
  AdminAdjustCreditsResponseDto,
  AdminListUsersQueryDto,
  AdminUpdateUserStatusDto,
  AdminUserDetailDto,
  AdminUserListResponseDto,
} from './dto/admin-core.dto';

@ApiTags('platform-admin-users')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly admin: AdminService) {}

  @Get()
  @ApiOperation({ summary: 'Search platform users' })
  @ApiResponse({ status: 200, type: AdminUserListResponseDto })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  list(
    @Query() query: AdminListUsersQueryDto,
  ): Promise<AdminUserListResponseDto> {
    return this.admin.listUsers(query);
  }

  @Get(':userId')
  @ApiOperation({ summary: 'Get platform user support detail' })
  @ApiParam({ name: 'userId', description: 'Clerk user id' })
  @ApiResponse({ status: 200, type: AdminUserDetailDto })
  @ApiResponse({ status: 404, description: 'User not found' })
  get(@Param('userId') userId: string): Promise<AdminUserDetailDto> {
    return this.admin.getUserDetail(userId);
  }

  @Patch(':userId/role')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update a user product role' })
  @ApiParam({ name: 'userId', description: 'Clerk user id' })
  @ApiResponse({ status: 200, type: AdminUserDetailDto })
  @ApiResponse({ status: 403, description: 'SUPER_ADMIN role required' })
  @ApiResponse({ status: 404, description: 'User not found' })
  updateRole(
    @Req() req: AuthenticatedRequest,
    @Param('userId') userId: string,
    @Body() dto: UpdateUserRoleDto,
  ): Promise<AdminUserDetailDto> {
    return this.admin.updateUserRole(userId, dto.role, req.admin!);
  }

  @Patch(':userId/status')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Suspend or restore a product user' })
  @ApiParam({ name: 'userId', description: 'Clerk user id' })
  @ApiResponse({ status: 200, type: AdminUserDetailDto })
  @ApiResponse({ status: 403, description: 'SUPER_ADMIN role required' })
  @ApiResponse({ status: 404, description: 'User not found' })
  updateStatus(
    @Req() req: AuthenticatedRequest,
    @Param('userId') userId: string,
    @Body() dto: AdminUpdateUserStatusDto,
  ): Promise<AdminUserDetailDto> {
    return this.admin.updateUserStatus(userId, req.admin!, dto);
  }

  @Post(':userId/credits')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Adjust a user credit balance' })
  @ApiParam({ name: 'userId', description: 'Clerk user id' })
  @ApiResponse({ status: 201, type: AdminAdjustCreditsResponseDto })
  @ApiResponse({ status: 403, description: 'SUPER_ADMIN role required' })
  @ApiResponse({ status: 404, description: 'User not found' })
  adjustCredits(
    @Req() req: AuthenticatedRequest,
    @Param('userId') userId: string,
    @Body() dto: AdminAdjustCreditsDto,
  ): Promise<AdminAdjustCreditsResponseDto> {
    return this.admin.adjustUserCredits(userId, req.admin!, dto);
  }
}
