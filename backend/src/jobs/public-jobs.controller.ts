import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JobsService } from './jobs.service';
import { PublicJobResponseDto } from './dto/job-response.dto';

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
