import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
import { Discipline, Specialization } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { InterviewsService } from './interviews.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { InterviewResponseDto } from './dto/interview-response.dto';
import { EvaluateInterviewDto } from './dto/evaluate-interview.dto';
import { EvaluationResponseDto } from './dto/evaluation-response.dto';
import { EvaluationStatusDto } from './dto/evaluation-status.dto';
import { InterviewListItemDto } from './dto/interview-list-item.dto';
import { DifficultySuggestionDto } from './dto/difficulty-suggestion.dto';
import { CodingAssignmentDto } from './dto/coding-assignment.dto';
import { CreatePracticeRetryDto } from './dto/practice-retry.dto';
import { GeneratePlanRequestDto } from './dto/generate-plan-request.dto';
import { GeneratedInterviewPlanDto } from './dto/interview-response.dto';
import { ReplayResponseDto } from './dto/replay-response.dto';
import {
  SubmitVisualSignalsDto,
  VisualSignalsAcceptedDto,
} from './dto/visual-signal.dto';
import {
  AiUsageScenarioDto,
  SubmitAiUsageAssessmentDto,
} from './dto/ai-usage-assessment.dto';
import {
  EnglishMcqAttemptResponseDto,
  EnglishMcqQuestionSetDto,
  SubmitEnglishMcqDto,
} from './dto/english-proficiency.dto';
import { VisualSignalsService } from './visual-signals.service';
import { ElevenlabsService } from '../elevenlabs/elevenlabs.service';
import type { Response } from 'express';
import { Res, StreamableFile } from '@nestjs/common';
import { PrepareInterviewRoomDto } from './dto/prepare-interview-room.dto';

/**
 * InterviewsController exposes REST endpoints for interview session management.
 *
 * All routes are protected by ClerkAuthGuard. The authenticated Clerk userId
 * is read from `request.auth.sub` — never trusted from the request body.
 */
@ApiTags('interviews')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('interviews')
export class InterviewsController {
  constructor(
    private readonly interviewsService: InterviewsService,
    private readonly elevenlabs: ElevenlabsService,
    private readonly visualSignals: VisualSignalsService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new interview session',
    description:
      'Creates a PENDING interview record for the authenticated candidate. ' +
      'Returns the interview UUID which is used as the session identifier. ' +
      'Optionally links the session to a specific job posting.',
  })
  @ApiResponse({
    status: 201,
    description: 'Interview session created — returns the session UUID',
    type: InterviewResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Validation error (invalid jobId format)',
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateInterviewDto,
  ): Promise<InterviewResponseDto> {
    return this.interviewsService.create(req.auth.sub, dto);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Fetch a single interview owned by the caller',
    description:
      'Returns the interview record including the topic + difficulty chosen ' +
      'at session start. The live-interview UI uses these to pass ' +
      '`dynamic_variables` to the ElevenLabs agent.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID' })
  @ApiResponse({
    status: 200,
    description: 'Interview found',
    type: InterviewResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Interview does not belong to the caller',
  })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<InterviewResponseDto> {
    return this.interviewsService.findOne(id, req.auth.sub);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a PENDING or IN_PROGRESS interview',
    description:
      'Lets the candidate clean up half-finished interviews from their ' +
      'dashboard. Completed interviews are permanent (part of the ' +
      'scoring history). Sequential-pipeline stages cannot be deleted ' +
      'individually — the whole pipeline must be cancelled instead.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID' })
  @ApiResponse({ status: 200, description: 'Interview deleted' })
  @ApiResponse({ status: 400, description: 'Interview state forbids deletion' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: "Not the caller's interview" })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  delete(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<{ deleted: true }> {
    return this.interviewsService.deleteInterview(id, req.auth.sub);
  }

  @Get('suggested-difficulty')
  @ApiOperation({
    summary: 'Suggest the next interview difficulty for the caller',
    description:
      'Returns an InterviewDifficulty enum + the reason behind it. The ' +
      'frontend uses this on the /interview/new picker to pre-select a ' +
      'level instead of forcing the candidate to guess. Optional query ' +
      'params narrow the consideration to interviews matching a specific ' +
      'discipline and/or specialization.',
  })
  @ApiQuery({ name: 'discipline', enum: Discipline, required: false })
  @ApiQuery({
    name: 'specialization',
    enum: Specialization,
    required: false,
  })
  @ApiResponse({
    status: 200,
    description: 'Recommended difficulty + reasoning',
    type: DifficultySuggestionDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  suggestedDifficulty(
    @Req() req: AuthenticatedRequest,
    @Query('discipline') discipline?: Discipline,
    @Query('specialization') specialization?: Specialization,
  ): Promise<DifficultySuggestionDto> {
    return this.interviewsService.getSuggestedDifficulty(req.auth.sub, {
      discipline: discipline ?? null,
      specialization: specialization ?? null,
    });
  }

  @Get()
  @ApiOperation({
    summary: "List the authenticated candidate's interviews",
    description:
      'Returns all interview sessions owned by the caller, newest first. ' +
      'Each row includes a lightweight evaluation summary (overall score and ' +
      'hasEvaluation flag) so the dashboard can render without follow-up calls.',
  })
  @ApiResponse({
    status: 200,
    description: 'Interview list',
    type: [InterviewListItemDto],
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  list(@Req() req: AuthenticatedRequest): Promise<InterviewListItemDto[]> {
    return this.interviewsService.listByCandidate(req.auth.sub);
  }

  @Post(':id/coding/auto-assign')
  @ApiOperation({
    summary: 'Auto-assign coding problem(s) to a LIVE_CODING interview',
    description:
      'Picks problem(s) from the curated bank matching the interview ' +
      "difficulty and writes them to the row's `selectedProblemIds`. " +
      'Idempotent — re-runs return the existing set without re-picking. ' +
      'Phase A picks 1 problem deterministically; Phase B will let the ' +
      'plan generator pick 1-3 with JD/CV awareness.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID', required: true })
  @ApiResponse({ status: 201, type: CodingAssignmentDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Interview not owned by caller' })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  autoAssignCodingProblems(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) interviewId: string,
  ): Promise<CodingAssignmentDto> {
    return this.interviewsService.autoAssignCodingProblems(
      interviewId,
      req.auth.sub,
    );
  }

  @Get(':id/ai-usage/scenario')
  @ApiOperation({
    summary: 'Fetch the AI Usage typed-assessment scenario',
    description:
      'Returns a deterministic AI Usage scenario for a caller-owned AI_USAGE interview. ' +
      'Rows come from recruiter-authored content when available, with curated fallback content for empty databases.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID', required: true })
  @ApiResponse({ status: 200, type: AiUsageScenarioDto })
  @ApiResponse({ status: 400, description: 'Interview is not AI_USAGE' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Interview not owned by caller' })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  getAiUsageScenario(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) interviewId: string,
  ): Promise<AiUsageScenarioDto> {
    return this.interviewsService.getAiUsageScenario(interviewId, req.auth.sub);
  }

  @Post(':id/ai-usage/submit')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Submit AI Usage typed responses and queue evaluation',
    description:
      'Persists the candidate prompt-authoring responses, builds a synthetic transcript, ' +
      'and queues the shared Deep Evaluation pipeline.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID', required: true })
  @ApiResponse({ status: 202, type: EvaluationStatusDto })
  @ApiResponse({ status: 400, description: 'Invalid submission or category' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Interview not owned by caller' })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  submitAiUsageAssessment(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) interviewId: string,
    @Body() dto: SubmitAiUsageAssessmentDto,
  ): Promise<EvaluationStatusDto> {
    return this.interviewsService.submitAiUsageAssessment(
      interviewId,
      req.auth.sub,
      dto.responses,
    );
  }

  @Get(':id/english/questions')
  @ApiOperation({
    summary: 'Fetch English Proficiency MCQ questions',
    description:
      'Returns the deterministic MCQ set for a caller-owned ENGLISH_PROFICIENCY interview. Correct answers are withheld until submission.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID', required: true })
  @ApiResponse({ status: 200, type: EnglishMcqQuestionSetDto })
  @ApiResponse({ status: 400, description: 'Interview is not English' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Interview not owned by caller' })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  getEnglishQuestions(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) interviewId: string,
  ): Promise<EnglishMcqQuestionSetDto> {
    return this.interviewsService.getEnglishMcqQuestions(
      interviewId,
      req.auth.sub,
    );
  }

  @Post(':id/english/submit')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Submit English MCQ answers and queue combined evaluation',
    description:
      'Auto-grades the MCQ answers, persists the attempt, and queues the shared evaluator. ' +
      'If a spoken conversationId was previously captured, the evaluator combines spoken and MCQ evidence.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID', required: true })
  @ApiResponse({ status: 202, type: EnglishMcqAttemptResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid answers or category' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Interview not owned by caller' })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  submitEnglishMcq(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) interviewId: string,
    @Body() dto: SubmitEnglishMcqDto,
  ): Promise<EnglishMcqAttemptResponseDto> {
    return this.interviewsService.submitEnglishMcqAttempt(
      interviewId,
      req.auth.sub,
      dto.answers,
    );
  }

  @Post(':id/plan/generate')
  @ApiOperation({
    summary: 'Generate (or regenerate) the dynamic outline for an interview',
    description:
      'Calls Gemini with the candidate CV + JD + seniority + time budget ' +
      'and persists the resulting outline on the row. The picker calls this ' +
      'before the candidate hits Start so it can show a preview screen — ' +
      'idempotent, can be re-run as many times as needed before the live ' +
      'session starts.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID', required: true })
  @ApiResponse({
    status: 201,
    description: 'Generated plan',
    type: GeneratedInterviewPlanDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Interview not owned by caller' })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  @ApiResponse({
    status: 500,
    description: 'Gemini failure — caller should retry',
  })
  generatePlan(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) interviewId: string,
    @Body() body: GeneratePlanRequestDto,
  ): Promise<GeneratedInterviewPlanDto> {
    return this.interviewsService.generatePlanForInterview(
      interviewId,
      req.auth.sub,
      body.timeBudgetMinutes ?? 30,
    );
  }

  @Post(':id/room/prepare')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Prepare a live voice room with its authoritative interview plan',
    description:
      'Ensures the caller-owned room has a server-generated CV/job alignment ' +
      'and exact tailored question contract before the browser may connect to ' +
      'the voice provider. Idempotent for already-prepared rooms.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID', required: true })
  @ApiResponse({
    status: 200,
    description: 'Prepared interview session',
    type: InterviewResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Category is not a voice room' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Interview not owned by caller' })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  prepareRoom(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) interviewId: string,
    @Body() body: PrepareInterviewRoomDto,
  ): Promise<InterviewResponseDto> {
    return this.interviewsService.prepareLiveRoom(
      interviewId,
      req.auth.sub,
      body.timeBudgetMinutes ?? 30,
    );
  }

  @Post(':id/practice-question')
  @ApiOperation({
    summary: "Retry a single question from this interview's scorecard",
    description:
      "Creates a brand-new PENDING interview that inherits this session's " +
      'category / discipline / specialization / difficulty / overrides, but ' +
      'with `practiceQuestion` set to the supplied question text. The ' +
      'ElevenLabs agent receives this as a dynamic variable and leads with ' +
      'it instead of the usual broad opener. Used by the per-question ' +
      'retry button on the results page.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the source interview the question came from',
    required: true,
  })
  @ApiResponse({
    status: 201,
    description: 'New retry interview created',
    type: InterviewResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Question text missing or invalid' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Source interview not owned by caller',
  })
  @ApiResponse({ status: 404, description: 'Source interview not found' })
  practiceRetry(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) sourceInterviewId: string,
    @Body() dto: CreatePracticeRetryDto,
  ): Promise<InterviewResponseDto> {
    return this.interviewsService.createPracticeRetry(
      sourceInterviewId,
      req.auth.sub,
      dto.question,
    );
  }

  @Post(':id/visual-signals')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Store compact camera-based visual affect signals',
    description:
      'Accepts time-windowed browser-side visual analysis for the caller-owned ' +
      'interview. The payload contains only derived scores such as attention, ' +
      'confidence and nervousness — never raw video, images or biometric templates. ' +
      'The final evaluator uses these signals as supporting evidence alongside the transcript.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID' })
  @ApiResponse({ status: 202, type: VisualSignalsAcceptedDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Interview does not belong to the caller',
  })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  submitVisualSignals(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SubmitVisualSignalsDto,
  ): Promise<VisualSignalsAcceptedDto> {
    return this.visualSignals.record(id, req.auth.sub, dto);
  }

  // Enqueue is cheap + idempotent, but cap it so a client can't spam the
  // worker queue. Comfortably above the first-attempt + a few manual retries.
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post(':id/evaluate')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Queue the Deep Evaluation pipeline for a finished interview',
    description:
      'Persists the conversationId, marks the interview QUEUED, and hands the ' +
      'slow transcript-fetch + Gemini scoring to a background worker — then ' +
      'returns immediately so the candidate is never blocked on an overloaded ' +
      'Gemini. Idempotent: re-posting a COMPLETED interview is a no-op; a ' +
      'FAILED one is re-queued (this is the "Retry evaluation" path). Poll ' +
      'GET /:id/evaluation/status for progress and GET /:id/evaluation for the ' +
      'finished scorecard.',
  })
  @ApiParam({
    name: 'id',
    description: 'Interview UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 202,
    description: 'Evaluation queued (or already completed)',
    type: EvaluationStatusDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Interview does not belong to the caller',
  })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  evaluate(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: EvaluateInterviewDto,
  ): Promise<EvaluationStatusDto> {
    return this.interviewsService.enqueueEvaluation(
      id,
      dto.conversationId ?? null,
      req.auth.sub,
    );
  }

  @Get(':id/evaluation/status')
  @ApiOperation({
    summary: 'Poll the detached evaluation status for an interview',
    description:
      'Returns QUEUED / PROCESSING / COMPLETED / FAILED (+ a failure reason). ' +
      'The results page polls this to show a "scoring…" state and to decide ' +
      'when to fetch the scorecard or offer a retry.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID' })
  @ApiResponse({ status: 200, type: EvaluationStatusDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Interview does not belong to the caller',
  })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  getEvaluationStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EvaluationStatusDto> {
    return this.interviewsService.getEvaluationStatus(id, req.auth.sub);
  }

  @Get(':id/evaluation')
  @ApiOperation({
    summary: 'Fetch the persisted Deep Evaluation scorecard',
    description:
      'Returns the InterviewEvaluation for the given interview. Used by the ' +
      'results page to render the scorecard without re-running the evaluator.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID' })
  @ApiResponse({
    status: 200,
    description: 'Evaluation found',
    type: EvaluationResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Interview does not belong to the caller',
  })
  @ApiResponse({
    status: 404,
    description: 'Interview or evaluation not found',
  })
  getEvaluation(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EvaluationResponseDto> {
    return this.interviewsService.getEvaluation(id, req.auth.sub);
  }

  @Get(':id/replay')
  @ApiOperation({
    summary: 'Get the transcript timeline for the replay page',
    description:
      'Returns the ordered transcript turns plus duration for a completed ' +
      'interview, so the replay UI can render a synced timeline next to ' +
      'the audio scrubber. Throws 404 when the interview never reached ' +
      'evaluation and therefore has no conversationId.',
  })
  @ApiResponse({
    status: 200,
    description: 'Replay timeline',
    type: ReplayResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Interview does not belong to the caller',
  })
  @ApiResponse({ status: 404, description: 'Interview or replay not found' })
  getReplay(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ReplayResponseDto> {
    return this.interviewsService.getReplay(id, req.auth.sub);
  }

  @Get(':id/audio')
  @ApiOperation({
    summary: 'Stream the rendered audio of a completed interview',
    description:
      'Proxies the audio bytes from ElevenLabs through this server. Done ' +
      'as a proxy (not a redirect) because the ElevenLabs URL requires ' +
      'an `xi-api-key` header that must never reach the browser.',
  })
  @ApiResponse({ status: 200, description: 'Audio stream (audio/mpeg)' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Interview does not belong to the caller',
  })
  @ApiResponse({ status: 404, description: 'Interview or audio not found' })
  async getAudio(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const conversationId =
      await this.interviewsService.getConversationIdForCandidate(
        id,
        req.auth.sub,
      );
    const { stream, contentType, contentLength } =
      await this.elevenlabs.getConversationAudio(conversationId);

    res.set({
      'Content-Type': contentType,
      // Tell the browser to play inline rather than download. Filename
      // is provided as a hint if the user explicitly hits "Save".
      'Content-Disposition': `inline; filename="interview-${id}.mp3"`,
      ...(contentLength ? { 'Content-Length': String(contentLength) } : {}),
      // Audio rarely changes — cache for an hour at most.
      'Cache-Control': 'private, max-age=3600',
    });

    // Adapt the WHATWG ReadableStream to a Node Readable for StreamableFile.
    // Node 20+ provides Readable.fromWeb so this is zero-cost.
    const { Readable } = await import('node:stream');
    return new StreamableFile(Readable.fromWeb(stream as never));
  }
}
