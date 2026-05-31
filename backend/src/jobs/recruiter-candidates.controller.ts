import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { Throttle } from '@nestjs/throttler';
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
import { PdfService } from './pdf.service';
import { RecruiterCopilotService } from './recruiter-copilot.service';
import { RecruiterCandidatesQueryDto } from './dto/recruiter-candidates-query.dto';
import { RecruiterCandidateRowDto } from './dto/recruiter-candidate-response.dto';
import { RecruiterCandidateDetailDto } from './dto/recruiter-candidate-detail.dto';
import {
  RecruiterRadarRequestDto,
  RecruiterRadarResponseDto,
} from './dto/recruiter-radar.dto';
import {
  BulkUpdateCandidateStatusDto,
  BulkUpdateCandidateStatusResponseDto,
  UpdateCandidateNoteDto,
  UpdateCandidateStatusDto,
} from './dto/update-candidate-review.dto';
import {
  CandidateCollaborationItemResponseDto,
  CreateCandidateCollaborationItemDto,
  UpdateCandidateCollaborationItemDto,
} from './dto/candidate-collaboration.dto';
import {
  RecruiterCandidateCopilotResponseDto,
  RecruiterCopilotCandidateQueryDto,
} from './dto/recruiter-copilot.dto';

/**
 * Recruiter candidate read models. These are derived from tagged
 * SequentialInterview rows and always scoped by the active Clerk org.
 */
@ApiTags('recruiter-candidates')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/candidates')
export class RecruiterCandidatesController {
  constructor(
    private readonly jobs: JobsService,
    private readonly pdf: PdfService,
    private readonly copilot: RecruiterCopilotService,
  ) {}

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
    return this.jobs.listRecruiterCandidates(
      req.auth.orgId!,
      query.jobId,
      query.status,
    );
  }

  @Get('export')
  @ApiOperation({ summary: 'Export candidate leaderboard as CSV' })
  async exportCsv(
    @Req() req: AuthenticatedRequest,
    @Query() query: RecruiterCandidatesQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const csv = await this.jobs.exportCandidatesCsv(
      req.auth.orgId!,
      query.jobId,
      query.status,
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="karworks-candidates.csv"',
    );
    res.send(csv);
  }

  @Get('export/pdf')
  // Bulk PDF is the heaviest endpoint here: one getCandidateDetail DB
  // round-trip per candidate plus a full @react-pdf render. Cap tighter
  // than the global 60/min so a scripted loop can't pin the event loop.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Export candidate scorecards as a branded PDF' })
  async exportPdf(
    @Req() req: AuthenticatedRequest,
    @Query() query: RecruiterCandidatesQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const rows = await this.jobs.listRecruiterCandidates(
      req.auth.orgId!,
      query.jobId,
      query.status,
    );
    const details = await Promise.all(
      rows.map((row) =>
        this.jobs.getCandidateDetail(
          req.auth.orgId!,
          row.sequentialInterviewId,
        ),
      ),
    );
    const buffer = await this.pdf.renderCandidateScorecards(details);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="karworks-candidate-scorecards.pdf"',
    );
    res.send(buffer);
  }

  @Get(':id/scorecard.pdf')
  @ApiOperation({ summary: 'Export one candidate scorecard as a branded PDF' })
  async scorecardPdf(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const detail = await this.jobs.getCandidateDetail(req.auth.orgId!, id);
    const buffer = await this.pdf.renderCandidateScorecard(detail);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="karworks-scorecard-${id}.pdf"`,
    );
    res.send(buffer);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update recruiter pipeline status for a candidate' })
  @ApiResponse({ status: 200, type: RecruiterCandidateDetailDto })
  updateStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCandidateStatusDto,
  ): Promise<RecruiterCandidateDetailDto> {
    return this.jobs.updateCandidateStatus(
      req.auth.orgId!,
      id,
      req.auth.sub,
      dto.pipelineStatus,
    );
  }

  @Post('bulk-status')
  @ApiOperation({
    summary: 'Bulk-move candidates to one pipeline stage',
    description:
      'Kanban bulk action. Every id must belong to the active org or the ' +
      'whole request 404s (no partial apply).',
  })
  @ApiResponse({ status: 201, type: BulkUpdateCandidateStatusResponseDto })
  bulkUpdateStatus(
    @Req() req: AuthenticatedRequest,
    @Body() dto: BulkUpdateCandidateStatusDto,
  ): Promise<BulkUpdateCandidateStatusResponseDto> {
    return this.jobs.bulkUpdateCandidateStatus(
      req.auth.orgId!,
      req.auth.sub,
      dto.sequentialInterviewIds,
      dto.pipelineStatus,
    );
  }

  @Patch(':id/note')
  @ApiOperation({ summary: 'Update private recruiter note for a candidate' })
  @ApiResponse({ status: 200, type: RecruiterCandidateDetailDto })
  updateNote(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCandidateNoteDto,
  ): Promise<RecruiterCandidateDetailDto> {
    return this.jobs.updateCandidateNote(
      req.auth.orgId!,
      id,
      req.auth.sub,
      dto.note ?? null,
    );
  }

  @Get(':id/collaboration')
  @ApiOperation({
    summary: 'List collaboration comments/tasks for a candidate',
  })
  @ApiResponse({ status: 200, type: [CandidateCollaborationItemResponseDto] })
  listCollaboration(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CandidateCollaborationItemResponseDto[]> {
    return this.jobs.listCandidateCollaboration(req.auth.orgId!, id);
  }

  @Post(':id/collaboration')
  @ApiOperation({ summary: 'Create a candidate collaboration item' })
  @ApiResponse({ status: 201, type: CandidateCollaborationItemResponseDto })
  createCollaboration(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCandidateCollaborationItemDto,
  ): Promise<CandidateCollaborationItemResponseDto> {
    return this.jobs.createCandidateCollaborationItem(
      req.auth.orgId!,
      id,
      req.auth.sub,
      dto,
    );
  }

  @Patch('collaboration/:itemId')
  @ApiOperation({ summary: 'Update a candidate collaboration item' })
  @ApiResponse({ status: 200, type: CandidateCollaborationItemResponseDto })
  updateCollaboration(
    @Req() req: AuthenticatedRequest,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: UpdateCandidateCollaborationItemDto,
  ): Promise<CandidateCollaborationItemResponseDto> {
    return this.jobs.updateCandidateCollaborationItem(
      req.auth.orgId!,
      itemId,
      req.auth.sub,
      dto,
    );
  }

  @Get(':id/copilot')
  @ApiOperation({
    summary: 'Generate or read a recruiter copilot summary for one candidate',
    description:
      'Advisory decision-support only. The summary is cached on the candidate flow and can be regenerated on demand.',
  })
  @ApiParam({ name: 'id', description: 'SequentialInterview UUID' })
  @ApiResponse({ status: 200, type: RecruiterCandidateCopilotResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  copilotSummary(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: RecruiterCopilotCandidateQueryDto,
  ): Promise<RecruiterCandidateCopilotResponseDto> {
    return this.copilot.summarizeCandidate(
      req.auth.orgId!,
      req.auth.sub,
      id,
      query.regenerate ?? false,
    );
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
