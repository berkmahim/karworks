import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JobsService } from './jobs.service';
import {
  PublicJobListResponseDto,
  PublicJobResponseDto,
} from './dto/job-response.dto';
import { PublicJobListQueryDto } from './dto/job-invitation.dto';

/**
 * Unauthenticated read surface for the magic-link landing. A candidate who
 * opens `/interview/sequential/setup?jobId=...` hits this to render the
 * "you're applying for X" card BEFORE signing in. Returns only the public
 * projection — no org id, recruiter, or other internal fields.
 */
@ApiTags('public-jobs')
@Controller('public/jobs')
export class PublicJobsController {
  constructor(private readonly jobs: JobsService) {}

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get()
  @ApiOperation({
    summary: 'List public, open job postings for the candidate directory',
  })
  @ApiResponse({ status: 200, type: PublicJobListResponseDto })
  listPublicJobs(
    @Query() query: PublicJobListQueryDto,
  ): Promise<PublicJobListResponseDto> {
    return this.jobs.listPublicJobs(query);
  }

  // Unauthenticated + IP-keyed: tighter than the global 60/min so a scraper
  // can't enumerate postings, but generous enough for a real candidate landing
  // (one fetch per page load).
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':id')
  @ApiOperation({ summary: 'Public job posting details for the apply landing' })
  @ApiParam({ name: 'id', description: 'JobPosting UUID' })
  @ApiResponse({ status: 200, type: PublicJobResponseDto })
  @ApiResponse({ status: 404, description: 'Job posting not found' })
  findPublic(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<PublicJobResponseDto> {
    return this.jobs.findPublic(id);
  }
}
