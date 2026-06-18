import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import { AdminOperationsService } from './admin-operations.service';
import {
  AdminRecruiterListResponseDto,
  AdminRecruiterQueryDto,
} from './dto/admin-operations.dto';

@ApiTags('platform-admin-recruiters')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/recruiters')
export class AdminRecruitersController {
  constructor(private readonly operations: AdminOperationsService) {}

  @Get()
  @ApiOperation({ summary: 'Search recruiter accounts across tenants' })
  @ApiResponse({ status: 200, type: AdminRecruiterListResponseDto })
  list(
    @Query() query: AdminRecruiterQueryDto,
  ): Promise<AdminRecruiterListResponseDto> {
    return this.operations.listRecruiters(query);
  }
}
