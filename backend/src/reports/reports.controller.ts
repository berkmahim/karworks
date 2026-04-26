import { Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { CompositeService } from './composite.service';
import { GlobalReportResponseDto } from './dto/global-report-response.dto';

@ApiTags('reports')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly compositeService: CompositeService) {}

  @Get('global')
  @ApiOperation({
    summary: "Fetch the authenticated candidate's global career report",
    description:
      'Returns the persisted GlobalReport if one exists. Returns 204 No Content ' +
      'if no report has been generated yet.',
  })
  @ApiResponse({ status: 200, type: GlobalReportResponseDto })
  @ApiResponse({ status: 204, description: 'No report generated yet' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  async getReport(
    @Req() req: AuthenticatedRequest,
  ): Promise<GlobalReportResponseDto | void> {
    const report = await this.compositeService.getReport(req.auth.sub);
    if (!report) return undefined;
    return report;
  }

  @Post('global/generate')
  @ApiOperation({
    summary: "Generate (or regenerate) the candidate's global career analysis",
    description:
      'Fetches the user profile, CV, and all completed interview evaluations, ' +
      'then synthesises them into a comprehensive GlobalReport via OpenAI. ' +
      'Requires at least one completed interview evaluation.',
  })
  @ApiResponse({ status: 201, type: GlobalReportResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 404,
    description: 'User not found or no evaluations exist',
  })
  generate(@Req() req: AuthenticatedRequest): Promise<GlobalReportResponseDto> {
    return this.compositeService.generateGlobalReport(req.auth.sub);
  }
}
