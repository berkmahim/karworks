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
import { NotFoundException } from '@nestjs/common';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { ProblemBankService } from './problem-bank.service';
import { CodingSubmissionService } from './coding-submission.service';
import { CodingHintService } from './coding-hint.service';
import { CodingProblemDto } from './dto/coding-problem.dto';
import { RunSubmissionDto } from './dto/run-submission.dto';
import { RunResultDto } from './dto/run-result.dto';
import { CodingResultsDto, CodeReviewDto } from './dto/coding-results.dto';
import { HintRequestDto, HintResponseDto } from './dto/hint-request.dto';
import type { CodingLanguage } from './executor.types';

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
    private readonly hints: CodingHintService,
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
      'UUID of the interview the candidate is currently solving in. ' +
      'Used to authorise that this problem was selected for them.',
  })
  @ApiResponse({ status: 200, type: CodingProblemDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description:
      'Interview is not owned by the caller, or the problem was not ' +
      'selected for this interview',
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
      'iteration stays snappy. Persists a CodingSubmission row with ' +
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
      behaviorEvents: dto.behaviorEvents,
    });
  }

  @Post('interviews/:interviewId/submit')
  @ApiOperation({
    summary: 'Submit candidate code against ALL test cases (final)',
    description:
      "Used by the editor's 'Submit' button. Hits visible + hidden " +
      'cases, persists with isFinal=true. The post-interview evaluator ' +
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
      behaviorEvents: dto.behaviorEvents,
    });
  }

  @Get('interviews/:interviewId/results/:problemId')
  @ApiOperation({
    summary: "Read the candidate's final-submission results for a problem",
    description:
      'Returns everything the /interview/[id]/coding/results page needs ' +
      'in one round-trip: final code, per-test breakdown, hint history, ' +
      'and the cached AI code review (if any). 404 when the candidate ' +
      'has run but never submitted final.',
  })
  @ApiParam({ name: 'interviewId', description: 'Interview UUID' })
  @ApiParam({ name: 'problemId', description: 'CodingProblem UUID' })
  @ApiResponse({ status: 200, type: CodingResultsDto })
  @ApiResponse({ status: 404, description: 'No final submission yet' })
  async getResults(
    @Req() req: AuthenticatedRequest,
    @Param('interviewId', new ParseUUIDPipe()) interviewId: string,
    @Param('problemId', new ParseUUIDPipe()) problemId: string,
  ): Promise<CodingResultsDto> {
    const submission = await this.submissions.getLatestFinalSubmission({
      interviewId,
      candidateId: req.auth.sub,
      problemId,
    });
    if (!submission) {
      throw new NotFoundException(
        'No final submission yet — submit your solution first.',
      );
    }

    // Hint history runs as a separate query because submissions and
    // hints have independent lifecycles. Cheap query — already
    // indexed by (interviewId, problemId, hintNumber).
    const hints = await this.hints.listHints({
      interviewId,
      candidateId: req.auth.sub,
      problemId,
    });

    return {
      submissionId: submission.submissionId,
      code: submission.code,
      language: submission.language,
      passedCount: submission.passedCount,
      totalCount: submission.totalCount,
      totalRuntimeMs: submission.totalRuntimeMs,
      totalMemoryKb: submission.totalMemoryKb,
      perTestResults: submission.perTestResults,
      codeReview: submission.codeReview,
      hints: hints.map((h) => ({
        hintNumber: h.hintNumber,
        content: h.content,
        createdAt: h.createdAt,
      })),
      integrity: submission.integrity,
      createdAt: submission.createdAt,
    };
  }

  @Post('submissions/:submissionId/review')
  @ApiOperation({
    summary: 'Generate (or return cached) AI code review for a submission',
    description:
      'First call runs Gemini and persists the result on the row. ' +
      'Subsequent calls return the cached review without re-calling ' +
      'the API — the candidate can re-visit results freely without ' +
      'burning more LLM cost.',
  })
  @ApiParam({ name: 'submissionId', description: 'CodingSubmission UUID' })
  @ApiResponse({ status: 200, type: CodeReviewDto })
  generateReview(
    @Req() req: AuthenticatedRequest,
    @Param('submissionId', new ParseUUIDPipe()) submissionId: string,
  ): Promise<CodeReviewDto> {
    return this.submissions.getOrGenerateCodeReview({
      submissionId,
      candidateId: req.auth.sub,
    });
  }

  @Post('interviews/:interviewId/hint')
  @ApiOperation({
    summary: 'Request a one-sentence hint while solving a coding problem',
    description:
      "Sends the candidate's current code + problem to Gemini, gets " +
      'back a calibrated nudge (never the full solution). Each hint is ' +
      'persisted with hintNumber + codeSnapshot so the recruiter ' +
      'dashboard can later show the hint history. Hint count does NOT ' +
      'automatically penalise the score in v1 — observability only.',
  })
  @ApiParam({ name: 'interviewId', description: 'Interview UUID' })
  @ApiResponse({ status: 201, type: HintResponseDto })
  requestHint(
    @Req() req: AuthenticatedRequest,
    @Param('interviewId', new ParseUUIDPipe()) interviewId: string,
    @Body() dto: HintRequestDto,
  ): Promise<HintResponseDto> {
    return this.hints.requestHint({
      interviewId,
      candidateId: req.auth.sub,
      problemId: dto.problemId,
      language: dto.language as CodingLanguage,
      code: dto.code,
    });
  }
}
