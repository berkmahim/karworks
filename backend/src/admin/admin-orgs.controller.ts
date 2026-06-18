import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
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
import { AdminRoles } from '../common/guards/admin-roles.decorator';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { AdminOperationsService } from './admin-operations.service';
import { AdminService } from './admin.service';
import { AdminOrgDetailDto, AdminOrgRowDto } from './dto/admin-core.dto';
import {
  AdminOrgSettingsResponseDto,
  AdminUpdateOrgSettingsDto,
} from './dto/admin-operations.dto';

@ApiTags('platform-admin-organizations')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/orgs')
export class AdminOrgsController {
  constructor(
    private readonly admin: AdminService,
    private readonly operations: AdminOperationsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List organizations known to the platform' })
  @ApiResponse({ status: 200, type: [AdminOrgRowDto] })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  list(): Promise<AdminOrgRowDto[]> {
    return this.admin.listOrganizations();
  }

  @Get(':clerkOrgId')
  @ApiOperation({ summary: 'Get organization support detail' })
  @ApiParam({ name: 'clerkOrgId', description: 'Clerk organization id' })
  @ApiResponse({ status: 200, type: AdminOrgDetailDto })
  @ApiResponse({ status: 404, description: 'Organization not found' })
  get(@Param('clerkOrgId') clerkOrgId: string): Promise<AdminOrgDetailDto> {
    return this.admin.getOrganization(clerkOrgId);
  }

  @Patch(':clerkOrgId/settings')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN, PlatformAdminRole.OPERATIONS)
  @ApiOperation({ summary: 'Update platform-managed organization settings' })
  @ApiParam({ name: 'clerkOrgId', description: 'Clerk organization id' })
  @ApiResponse({ status: 200, type: AdminOrgSettingsResponseDto })
  @ApiResponse({
    status: 403,
    description: 'SUPER_ADMIN or OPERATIONS required',
  })
  updateSettings(
    @Req() req: AuthenticatedRequest,
    @Param('clerkOrgId') clerkOrgId: string,
    @Body() dto: AdminUpdateOrgSettingsDto,
  ): Promise<AdminOrgSettingsResponseDto> {
    return this.operations.updateOrgSettings(clerkOrgId, req.admin!, dto);
  }
}
