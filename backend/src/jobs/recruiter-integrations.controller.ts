import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { OrgAdminGuard } from '../common/guards/org-admin.guard';
import { RecruiterGuard } from '../common/guards/recruiter.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { JobsService } from './jobs.service';
import {
  AtsIntegrationResponseDto,
  UpsertAtsIntegrationDto,
} from './dto/ats-integration.dto';

@ApiTags('recruiter-integrations')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/integrations')
export class RecruiterIntegrationsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  @ApiOperation({
    summary: 'List configured ATS integrations for the active org',
  })
  @ApiResponse({ status: 200, type: [AtsIntegrationResponseDto] })
  list(@Req() req: AuthenticatedRequest): Promise<AtsIntegrationResponseDto[]> {
    return this.jobs.listAtsIntegrations(req.auth.orgId!);
  }

  @Put()
  @UseGuards(OrgAdminGuard)
  @ApiOperation({ summary: 'Create or update an ATS integration placeholder' })
  @ApiResponse({ status: 200, type: AtsIntegrationResponseDto })
  upsert(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpsertAtsIntegrationDto,
  ): Promise<AtsIntegrationResponseDto> {
    return this.jobs.upsertAtsIntegration(req.auth.orgId!, req.auth.sub, dto);
  }
}
