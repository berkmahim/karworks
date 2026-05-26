import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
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
  RecruiterOrgSettingsResponseDto,
  UpdateRecruiterOrgSettingsDto,
} from './dto/recruiter-org-settings.dto';

@ApiTags('recruiter-settings')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/settings')
export class RecruiterSettingsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  @ApiOperation({ summary: 'Get enterprise org settings for the active org' })
  @ApiResponse({ status: 200, type: RecruiterOrgSettingsResponseDto })
  get(
    @Req() req: AuthenticatedRequest,
  ): Promise<RecruiterOrgSettingsResponseDto> {
    return this.jobs.getRecruiterOrgSettings(req.auth.orgId!);
  }

  @Patch()
  @UseGuards(OrgAdminGuard)
  @ApiOperation({ summary: 'Update enterprise org settings' })
  @ApiResponse({ status: 200, type: RecruiterOrgSettingsResponseDto })
  update(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateRecruiterOrgSettingsDto,
  ): Promise<RecruiterOrgSettingsResponseDto> {
    return this.jobs.updateRecruiterOrgSettings(
      req.auth.orgId!,
      req.auth.sub,
      dto,
    );
  }
}
