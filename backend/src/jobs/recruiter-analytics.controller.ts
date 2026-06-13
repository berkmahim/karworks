import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { RecruiterGuard } from '../common/guards/recruiter.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { JobsService } from './jobs.service';
import { RecruiterAnalyticsResponseDto } from './dto/recruiter-analytics.dto';
import { RecruiterAnalyticsQueryDto } from './dto/recruiter-analytics-query.dto';
import { HiringDefensibilityResponseDto } from './dto/hiring-defensibility.dto';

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
      'completion, pipeline status counts, and a rolling weekly activity ' +
      'time series. Pass `jobId` to scope every panel to one posting.',
  })
  @ApiResponse({ status: 200, type: RecruiterAnalyticsResponseDto })
  summary(
    @Req() req: AuthenticatedRequest,
    @Query() query: RecruiterAnalyticsQueryDto,
  ): Promise<RecruiterAnalyticsResponseDto> {
    return this.jobs.getRecruiterAnalytics(req.auth.orgId!, query.jobId);
  }

  @Get('hiring-defensibility')
  @ApiOperation({
    summary: 'Defensible-hiring analytics for the active organization',
    description:
      'Quantifies whether hiring decisions track the interview evidence: ' +
      'score statistics per decision group (advanced / rejected / pending), ' +
      'the separation between advanced and rejected medians, the share of ' +
      'decisions backed by a score, and the specific decisions that ' +
      'contradict the scores (and therefore need a documented rationale). ' +
      'Pass `jobId` to scope to one posting.',
  })
  @ApiResponse({ status: 200, type: HiringDefensibilityResponseDto })
  hiringDefensibility(
    @Req() req: AuthenticatedRequest,
    @Query() query: RecruiterAnalyticsQueryDto,
  ): Promise<HiringDefensibilityResponseDto> {
    return this.jobs.getHiringDefensibility(req.auth.orgId!, query.jobId);
  }

  @Get('export.csv')
  @ApiOperation({
    summary: 'Export per-job analytics as CSV',
    description:
      'One row per job posting: status, expiry, funnel totals, completion ' +
      'rate, average score, and a per-pipeline-status breakdown. Most ' +
      'spreadsheet-useful slice of the dashboard data. The export itself ' +
      'is recorded in the audit log.',
  })
  @ApiProduces('text/csv')
  async exportCsv(
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ): Promise<void> {
    const csv = await this.jobs.exportAnalyticsCsv(
      req.auth.orgId!,
      req.auth.sub,
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="karworks-analytics.csv"',
    );
    res.send(csv);
  }
}
