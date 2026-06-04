import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { CandidateInsightsService } from './candidate-insights.service';
import { CalibrationResponseDto } from './dto/calibration-response.dto';
import { LearningPlanResponseDto } from './dto/learning-plan-response.dto';
import { BenchmarkResponseDto } from './dto/benchmark-response.dto';
import { PortfolioResponseDto } from './dto/portfolio-response.dto';
import { ReplayInsightsResponseDto } from './dto/replay-insights-response.dto';
import { ProgressResponseDto } from './dto/progress-response.dto';
import { SkillGapResponseDto } from './dto/skill-gap-response.dto';
import { LearningLoopResponseDto } from './dto/learning-loop-response.dto';

@ApiTags('candidate-insights')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('candidate-insights')
export class CandidateInsightsController {
  constructor(private readonly insights: CandidateInsightsService) {}

  @Get('calibration')
  @ApiOperation({
    summary: 'Get interview calibration defaults and option copy',
    description:
      'Returns category/difficulty option metadata plus defaults derived from ' +
      'the candidate profile and recent interview performance. The frontend ' +
      'uses this to power Interview Calibration Mode before creating a session.',
  })
  @ApiResponse({ status: 200, type: CalibrationResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  getCalibration(
    @Req() req: AuthenticatedRequest,
  ): Promise<CalibrationResponseDto> {
    return this.insights.getCalibration(req.auth.sub);
  }

  @Get('interviews/:id/learning-plan')
  @ApiOperation({
    summary: 'Generate a personal learning plan from one evaluated interview',
    description:
      'Builds a deterministic 7-day plan from question feedback, skill ' +
      'ratings, delivery notes, and scorecard weaknesses. Requires ownership.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID' })
  @ApiResponse({ status: 200, type: LearningPlanResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Interview not owned by caller' })
  @ApiResponse({
    status: 404,
    description: 'Interview or evaluation not found',
  })
  getLearningPlan(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) interviewId: string,
  ): Promise<LearningPlanResponseDto> {
    return this.insights.getLearningPlan(req.auth.sub, interviewId);
  }

  @Get('progress')
  @ApiOperation({
    summary: 'Candidate progress timeline + roll-up summary',
    description:
      'Returns a chronological score timeline, a first/latest/best/average ' +
      'summary with trend, and a per-category breakdown across every ' +
      'evaluated interview. Powers the candidate growth dashboard.',
  })
  @ApiResponse({ status: 200, type: ProgressResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  getProgress(@Req() req: AuthenticatedRequest): Promise<ProgressResponseDto> {
    return this.insights.getProgress(req.auth.sub);
  }

  @Get('skill-gaps')
  @ApiOperation({
    summary: 'Skill-gap tracker across all evaluated interviews',
    description:
      'Aggregates per-axis skill ratings across sessions, buckets each into ' +
      'focus/developing/strong, and surfaces the weakest first with a ' +
      'learning-plan deep link (focusInterviewId).',
  })
  @ApiResponse({ status: 200, type: SkillGapResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  getSkillGaps(@Req() req: AuthenticatedRequest): Promise<SkillGapResponseDto> {
    return this.insights.getSkillGaps(req.auth.sub);
  }

  @Get('learning-loop')
  @ApiOperation({
    summary: 'Build the candidate’s next practice loop',
    description:
      'Combines progress trend, skill gaps, weak-skill drills, and a repeat ' +
      'interview recommendation into one action plan. Deterministic and based ' +
      'only on already-persisted scorecard data.',
  })
  @ApiResponse({ status: 200, type: LearningLoopResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  getLearningLoop(
    @Req() req: AuthenticatedRequest,
  ): Promise<LearningLoopResponseDto> {
    return this.insights.getLearningLoop(req.auth.sub);
  }

  @Get('benchmarks')
  @ApiOperation({
    summary: 'Benchmark the candidate against the current scored cohort',
    description:
      'Compares the candidate average scores against completed interviews in ' +
      'the same dominant category/difficulty cohort. Returns percentile and ' +
      'cohort size so the UI can be honest when the sample is small.',
  })
  @ApiResponse({ status: 200, type: BenchmarkResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  getBenchmarks(
    @Req() req: AuthenticatedRequest,
  ): Promise<BenchmarkResponseDto> {
    return this.insights.getBenchmarks(req.auth.sub);
  }

  @Get('portfolio')
  @ApiOperation({
    summary: 'Build an authenticated public-profile preview',
    description:
      'Returns a sanitized portfolio payload built from profile, project, CV ' +
      'analysis, and global report data. It is a preview only; public sharing ' +
      'should require a future explicit publish-consent model.',
  })
  @ApiResponse({ status: 200, type: PortfolioResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'Candidate not found' })
  getPortfolio(
    @Req() req: AuthenticatedRequest,
  ): Promise<PortfolioResponseDto> {
    return this.insights.getPortfolio(req.auth.sub);
  }

  @Get('interviews/:id/replay-insights')
  @ApiOperation({
    summary: 'Summarize replay moments and practice prompts',
    description:
      'Derives replay intelligence from question feedback and delivery metrics ' +
      'so replay pages can highlight weak answers, strong moments, and ' +
      'practice prompts without a new LLM call.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID' })
  @ApiResponse({ status: 200, type: ReplayInsightsResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Interview not owned by caller' })
  @ApiResponse({
    status: 404,
    description: 'Interview or evaluation not found',
  })
  getReplayInsights(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) interviewId: string,
  ): Promise<ReplayInsightsResponseDto> {
    return this.insights.getReplayInsights(req.auth.sub, interviewId);
  }
}
