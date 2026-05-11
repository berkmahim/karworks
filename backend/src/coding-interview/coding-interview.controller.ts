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
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { ProblemBankService } from './problem-bank.service';
import { CodingSubmissionService } from './coding-submission.service';
import { CodingProblemDto } from './dto/coding-problem.dto';
import { RunSubmissionDto } from './dto/run-submission.dto';
import { RunResultDto } from './dto/run-result.dto';

/**
 * Live-coding endpoints. All routes are auth-gated by Clerk; ownership
 * checks happen inside each service so a candidate can never operate on
 * another candidate's interview.
 *
 * URL shape:
 *   GET  /coding/problems/:problemId?interviewId=...   — fetch problem statement
 *   POST /coding/interviews/:interviewId/run           — fast feedback (visible cases)
 *   POST /coding/interviews/:interviewId/submit        — final submission (all cases)
 *
 * The problem-fetch endpoint takes interviewId as a query param rather
 * than a path segment because the candidate may want to look at the
 * problem from multiple surfaces (results page, replay page) without
 * always being inside an interview's URL prefix.
 */
@ApiTags('coding-interview')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('coding')
export class CodingInterviewController {
  constructor(
    private readonly problems: ProblemBankService,
    private readonly submissions: CodingSubmissionService,
  ) {}

  @Get('problems/:problemId')
  @ApiOperation({
    summary: 'Fetch a coding problem the candidate is interviewing on',
    description:
      'Returns the problem statement, examples, constraints, starter ' +
      'code, and VISIBLE test cases. Hidden test cases are never ' +
      'returned — only their count is exposed via `hiddenTestCount`.',
  })
  @ApiParam({ name: 'problemId', description: 'CodingProblem UUID' })
  @ApiQuery({
    name: 'interviewId',
    description:
      "UUID of the interview the candidate is currently solving in. " +
      'Used to authorise that this problem was selected for them.',
  })
  @ApiResponse({ status: 200, type: CodingProblemDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description:
      'Interview is not owned by the caller, or the problem was not ' +
      "selected for this interview",
  })
  @ApiResponse({ status: 404, description: 'Interview or problem not found' })
  getProblem(
    @Req() req: AuthenticatedRequest,
    @Param('problemId', new ParseUUIDPipe()) problemId: string,
    @Query('interviewId', new ParseUUIDPipe()) interviewId: string,
  ): Promise<CodingProblemDto> {
    return this.problems.getProblemForCandidate(
      interviewId,
      problemId,
      req.auth.sub,
    );
  }

  @Post('interviews/:interviewId/run')
  @ApiOperation({
    summary: 'Run candidate code against VISIBLE test cases (fast feedback)',
    description:
      "Used by the editor's 'Run' button. Hits visible cases only so " +
      "iteration stays snappy. Persists a CodingSubmission row with " +
      "isFinal=false; doesn't lock anything in for the post-interview " +
      'evaluator.',
  })
  @ApiParam({ name: 'interviewId', description: 'Interview UUID' })
  @ApiResponse({ status: 201, type: RunResultDto })
  runVisible(
    @Req() req: AuthenticatedRequest,
    @Param('interviewId', new ParseUUIDPipe()) interviewId: string,
    @Body() dto: RunSubmissionDto,
  ): Promise<RunResultDto> {
    return this.submissions.runOrSubmit({
      interviewId,
      candidateId: req.auth.sub,
      problemId: dto.problemId,
      language: dto.language,
      code: dto.code,
      // The endpoint hard-codes isFinal=false regardless of body so a
      // misbehaving client can't sneak a "Run" press into the final
      // submission set. The Submit endpoint mirrors this for true.
      isFinal: false,
    });
  }

  @Post('interviews/:interviewId/submit')
  @ApiOperation({
    summary: 'Submit candidate code against ALL test cases (final)',
    description:
      "Used by the editor's 'Submit' button. Hits visible + hidden " +
      "cases, persists with isFinal=true. The post-interview evaluator " +
      'reads only isFinal=true submissions when scoring code work.',
  })
  @ApiParam({ name: 'interviewId', description: 'Interview UUID' })
  @ApiResponse({ status: 201, type: RunResultDto })
  submitFinal(
    @Req() req: AuthenticatedRequest,
    @Param('interviewId', new ParseUUIDPipe()) interviewId: string,
    @Body() dto: RunSubmissionDto,
  ): Promise<RunResultDto> {
    return this.submissions.runOrSubmit({
      interviewId,
      candidateId: req.auth.sub,
      problemId: dto.problemId,
      language: dto.language,
      code: dto.code,
      isFinal: true,
    });
  }
}
