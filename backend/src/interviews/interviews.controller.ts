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
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { InterviewsService } from './interviews.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { InterviewResponseDto } from './dto/interview-response.dto';
import { EvaluateInterviewDto } from './dto/evaluate-interview.dto';
import { EvaluationResponseDto } from './dto/evaluation-response.dto';
import { InterviewListItemDto } from './dto/interview-list-item.dto';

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
  constructor(private readonly interviewsService: InterviewsService) {}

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

  @Post(':id/evaluate')
  @ApiOperation({
    summary: 'Run the Deep Evaluation pipeline on a finished interview',
    description:
      "Fetches the ElevenLabs transcript, fuses it with the candidate's CV " +
      'and declared profile, then calls the evaluation engine to produce a ' +
      'structured scorecard. Idempotent — returns the existing scorecard if ' +
      'evaluation has already been run for this interview.',
  })
  @ApiParam({
    name: 'id',
    description: 'Interview UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 201,
    description: 'Evaluation produced',
    type: EvaluationResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Interview does not belong to the caller',
  })
  @ApiResponse({
    status: 404,
    description: 'Interview or conversation not found',
  })
  evaluate(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: EvaluateInterviewDto,
  ): Promise<EvaluationResponseDto> {
    return this.interviewsService.evaluate(
      id,
      dto.conversationId,
      req.auth.sub,
    );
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
}
