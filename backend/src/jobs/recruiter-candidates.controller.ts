import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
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
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { RecruiterGuard } from '../common/guards/recruiter.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { JobsService } from './jobs.service';
import { RecruiterCandidatesQueryDto } from './dto/recruiter-candidates-query.dto';
import { RecruiterCandidateRowDto } from './dto/recruiter-candidate-response.dto';
import { RecruiterCandidateDetailDto } from './dto/recruiter-candidate-detail.dto';
import {
  RecruiterRadarRequestDto,
  RecruiterRadarResponseDto,
} from './dto/recruiter-radar.dto';

/**
 * Recruiter candidate read models. These are derived from tagged
 * SequentialInterview rows and always scoped by the active Clerk org.
 */
@ApiTags('recruiter-candidates')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/candidates')
export class RecruiterCandidatesController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  @ApiOperation({
    summary: 'List org-scoped candidate leaderboard rows',
    description:
      'Returns candidates who started from recruiter job links, optionally ' +
      'filtered by jobId. Sorted by overallScore desc with incomplete rows last.',
  })
  @ApiResponse({ status: 200, type: [RecruiterCandidateRowDto] })
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: RecruiterCandidatesQueryDto,
  ): Promise<RecruiterCandidateRowDto[]> {
    return this.jobs.listRecruiterCandidates(req.auth.orgId!, query.jobId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Drill into one candidate pipeline (per-stage scorecards)',
    description:
      'Returns the rolled-up header plus a scorecard per stage — scores, ' +
      'strengths, weaknesses, detailed feedback and skill axes. Org-scoped: a ' +
      'flow from another tenant returns 404.',
  })
  @ApiParam({ name: 'id', description: 'SequentialInterview UUID' })
  @ApiResponse({ status: 200, type: RecruiterCandidateDetailDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  detail(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<RecruiterCandidateDetailDto> {
    return this.jobs.getCandidateDetail(req.auth.orgId!, id);
  }

  @Post('radar')
  @ApiOperation({
    summary: 'Compare 2-3 recruiter candidates on shared radar axes',
    description:
      'Batch endpoint for the comparison radar. Every requested flow must ' +
      'belong to the active org; otherwise the whole request returns 404.',
  })
  @ApiResponse({ status: 200, type: RecruiterRadarResponseDto })
  radar(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RecruiterRadarRequestDto,
  ): Promise<RecruiterRadarResponseDto> {
    return this.jobs.compareCandidateRadars(
      req.auth.orgId!,
      dto.sequentialInterviewIds,
    );
  }
}
