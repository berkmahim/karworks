import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { RecruiterGuard } from '../common/guards/recruiter.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { JobsService } from './jobs.service';
import { RecruiterAnalyticsResponseDto } from './dto/recruiter-analytics.dto';

@ApiTags('recruiter-analytics')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/analytics')
export class RecruiterAnalyticsController {
  constructor(private readonly jobs: JobsService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'Get org-scoped recruiter pipeline analytics',
    description:
      'Returns enterprise dashboard metrics derived from the active ' +
      'organization: job health, candidate funnel, score distribution, stage ' +
      'completion and pipeline status counts.',
  })
  @ApiResponse({ status: 200, type: RecruiterAnalyticsResponseDto })
  summary(
    @Req() req: AuthenticatedRequest,
  ): Promise<RecruiterAnalyticsResponseDto> {
    return this.jobs.getRecruiterAnalytics(req.auth.orgId!);
  }
}
