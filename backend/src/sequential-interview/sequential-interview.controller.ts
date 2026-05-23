import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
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
import { Throttle } from '@nestjs/throttler';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { SequentialInterviewService } from './sequential-interview.service';
import { CreateSequentialInterviewDto } from './dto/create-sequential-interview.dto';
import { CreateFromJobDto } from './dto/create-from-job.dto';
import { SequentialInterviewResponseDto } from './dto/sequential-interview-response.dto';

/**
 * REST surface for sequential interview flows. Two endpoints today:
 *
 *   POST /sequential-interviews
 *     Creates a new flow + its 3 child Interview rows in one
 *     transaction. All three stages (HR, technical, coding) start at
 *     PENDING and are completed by the candidate in order.
 *
 *   GET /sequential-interviews/:id
 *     Read the current state of a flow. The service recomputes parent
 *     status from stage scores on every read, so the response is
 *     always in sync with the child Interviews — no manual "advance"
 *     endpoint needed.
 *
 * No "delete" / "abandon" endpoint in v1. If we later want one,
 * SequentialInterviewStatus already has an ABANDONED value reserved.
 */
@ApiTags('sequential-interviews')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('sequential-interviews')
export class SequentialInterviewController {
  constructor(private readonly sequential: SequentialInterviewService) {}

  @Post()
  @ApiOperation({
    summary: 'Start a new HR → Technical → Coding sequential interview',
    description:
      'Creates the parent SequentialInterview plus three child ' +
      'Interview rows (HR, Technical and Coding — all PENDING). ' +
      'Shared context (JD + difficulty) propagates to every stage.',
  })
  @ApiResponse({
    status: 201,
    type: SequentialInterviewResponseDto,
    description: 'The new flow with all three stages populated.',
  })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateSequentialInterviewDto,
  ): Promise<SequentialInterviewResponseDto> {
    return this.sequential.create(req.auth.sub, dto);
  }

  // Each call creates 1-3 Interview rows, so cap it well below the global
  // 60/min — a real candidate starts one pipeline, not ten.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('from-job')
  @ApiOperation({
    summary: 'Start the pipeline a recruiter configured on a job posting',
    description:
      'Magic-link entry point. The candidate is authenticated (Clerk ' +
      'sign-in) and the JobPosting supplies the stage subset, seniority, ' +
      'JD and track hints. The new flow is tagged with the posting + org ' +
      'so it rolls up on the recruiter dashboard.',
  })
  @ApiResponse({
    status: 201,
    type: SequentialInterviewResponseDto,
    description: 'The new flow with the configured stages populated.',
  })
  @ApiResponse({ status: 403, description: 'Posting closed or has no stages' })
  @ApiResponse({ status: 404, description: 'Job posting not found' })
  createFromJob(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateFromJobDto,
  ): Promise<SequentialInterviewResponseDto> {
    return this.sequential.createFromJob(req.auth.sub, dto.jobId);
  }

  @Get()
  @ApiOperation({
    summary: "List the caller's sequential flows (newest first)",
    description:
      'Flat shape — no per-stage detail. Used by the side-by-side ' +
      'comparison page to populate its dropdowns.',
  })
  @ApiResponse({ status: 200 })
  list(@Req() req: AuthenticatedRequest) {
    return this.sequential.listByCandidate(req.auth.sub);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get the current state of a sequential flow',
    description:
      'Returns every stage with its current status + score, plus a ' +
      '`nextStage` hint telling the UI which card to highlight. ' +
      'Status is derived on read — no need to "advance" manually.',
  })
  @ApiParam({ name: 'id', description: 'SequentialInterview UUID' })
  @ApiResponse({ status: 200, type: SequentialInterviewResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Flow does not belong to the caller',
  })
  @ApiResponse({ status: 404, description: 'Flow not found' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<SequentialInterviewResponseDto> {
    return this.sequential.findOne(id, req.auth.sub);
  }
}
