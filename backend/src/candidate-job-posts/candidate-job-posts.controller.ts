import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { CandidateJobPostsService } from './candidate-job-posts.service';
import {
  CandidateJobPostResponseDto,
  CreateCandidateJobPostDto,
  StartCandidateJobPostInterviewResponseDto,
  UpdateCandidateJobPostDto,
} from './dto/candidate-job-post.dto';

/**
 * Candidate-facing saved external job posts. A candidate can paste any posting,
 * get extracted requirements + fit analysis, and start a tailored interview.
 */
@ApiTags('candidate-job-posts')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('candidate/job-posts')
export class CandidateJobPostsController {
  constructor(private readonly posts: CandidateJobPostsService) {}

  @Post()
  @ApiOperation({ summary: 'Analyze and save an external job posting' })
  @ApiResponse({ status: 201, type: CandidateJobPostResponseDto })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateCandidateJobPostDto,
  ): Promise<CandidateJobPostResponseDto> {
    return this.posts.create(req.auth.sub, dto);
  }

  @Get()
  @ApiOperation({ summary: "List the candidate's saved job posts" })
  @ApiResponse({ status: 200, type: [CandidateJobPostResponseDto] })
  list(
    @Req() req: AuthenticatedRequest,
  ): Promise<CandidateJobPostResponseDto[]> {
    return this.posts.list(req.auth.sub);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one saved external job posting' })
  @ApiParam({ name: 'id', description: 'CandidateJobPost UUID' })
  @ApiResponse({ status: 200, type: CandidateJobPostResponseDto })
  @ApiResponse({ status: 404, description: 'Not found for this candidate' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CandidateJobPostResponseDto> {
    return this.posts.findOne(id, req.auth.sub);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Rename a saved external job posting' })
  @ApiParam({ name: 'id', description: 'CandidateJobPost UUID' })
  @ApiResponse({ status: 200, type: CandidateJobPostResponseDto })
  @ApiResponse({ status: 404, description: 'Not found for this candidate' })
  rename(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCandidateJobPostDto,
  ): Promise<CandidateJobPostResponseDto> {
    return this.posts.rename(id, req.auth.sub, dto);
  }

  @Post(':id/start')
  @ApiOperation({ summary: 'Start a tailored interview from a saved job post' })
  @ApiParam({ name: 'id', description: 'CandidateJobPost UUID' })
  @ApiResponse({ status: 201, type: StartCandidateJobPostInterviewResponseDto })
  @ApiResponse({ status: 404, description: 'Not found for this candidate' })
  start(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<StartCandidateJobPostInterviewResponseDto> {
    return this.posts.startInterview(id, req.auth.sub);
  }
}
