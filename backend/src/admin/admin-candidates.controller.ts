import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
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
import { AdminRoles } from '../common/guards/admin-roles.decorator';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { AdminOperationsService } from './admin-operations.service';
import {
  AdminCandidateDetailDto,
  AdminCandidateListResponseDto,
  AdminCandidateQueryDto,
  AdminUpdateCandidateReviewDto,
} from './dto/admin-operations.dto';

@ApiTags('platform-admin-candidates')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/candidates')
export class AdminCandidatesController {
  constructor(private readonly operations: AdminOperationsService) {}

  @Get()
  @ApiOperation({ summary: 'Search candidate pipelines across tenants' })
  @ApiResponse({ status: 200, type: AdminCandidateListResponseDto })
  list(
    @Query() query: AdminCandidateQueryDto,
  ): Promise<AdminCandidateListResponseDto> {
    return this.operations.listCandidates(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one candidate pipeline across tenants' })
  @ApiParam({ name: 'id', description: 'SequentialInterview UUID' })
  @ApiResponse({ status: 200, type: AdminCandidateDetailDto })
  @ApiResponse({ status: 404, description: 'Candidate pipeline not found' })
  get(@Param('id') id: string): Promise<AdminCandidateDetailDto> {
    return this.operations.getCandidate(id);
  }

  @Patch(':id/review')
  @AdminRoles(
    PlatformAdminRole.SUPER_ADMIN,
    PlatformAdminRole.OPERATIONS,
    PlatformAdminRole.SALES,
  )
  @ApiOperation({ summary: 'Override candidate pipeline review state' })
  @ApiParam({ name: 'id', description: 'SequentialInterview UUID' })
  @ApiResponse({ status: 200, type: AdminCandidateDetailDto })
  updateReview(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: AdminUpdateCandidateReviewDto,
  ): Promise<AdminCandidateDetailDto> {
    return this.operations.updateCandidateReview(id, req.admin!, dto);
  }
}
