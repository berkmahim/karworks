import { Body, Controller, Param, Patch, Req, UseGuards } from '@nestjs/common';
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
import {
  AdminJobStatusResponseDto,
  AdminUpdateJobStatusDto,
} from './dto/admin-operations.dto';

@ApiTags('platform-admin-jobs')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/jobs')
export class AdminJobsController {
  constructor(private readonly operations: AdminOperationsService) {}

  @Patch(':id/status')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN, PlatformAdminRole.OPERATIONS)
  @ApiOperation({ summary: 'Force update or admin-lock a job posting' })
  @ApiParam({ name: 'id', description: 'JobPosting UUID' })
  @ApiResponse({ status: 200, type: AdminJobStatusResponseDto })
  @ApiResponse({ status: 404, description: 'Job posting not found' })
  updateStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: AdminUpdateJobStatusDto,
  ): Promise<AdminJobStatusResponseDto> {
    return this.operations.updateJobStatus(id, req.admin!, dto);
  }
}
