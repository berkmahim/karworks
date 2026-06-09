import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import { AdminService } from './admin.service';
import { AdminOrgDetailDto, AdminOrgRowDto } from './dto/admin-core.dto';

@ApiTags('platform-admin-organizations')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard)
@Controller('admin/orgs')
export class AdminOrgsController {
  constructor(private readonly admin: AdminService) {}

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
}
