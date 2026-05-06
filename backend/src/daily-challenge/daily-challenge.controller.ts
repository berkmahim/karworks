import { Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { InterviewResponseDto } from '../interviews/dto/interview-response.dto';
import { DailyChallengeService } from './daily-challenge.service';
import { DailyChallengeStatusDto } from './dto/daily-challenge-status.dto';

/**
 * `/daily-challenge/*` — every route is auth-gated by Clerk.
 *
 * Two endpoints intentionally:
 *  - `GET /today` — pure read; safe to call on every dashboard mount.
 *  - `POST /today/start` — idempotent write; creates today's interview row
 *    on the first call, returns the same row on subsequent calls.
 */
@ApiTags('daily-challenge')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('daily-challenge')
export class DailyChallengeController {
  constructor(private readonly daily: DailyChallengeService) {}

  @Get('today')
  @ApiOperation({
    summary: "Get today's daily challenge + the caller's attempt status",
    description:
      "Returns the curated question for today (UTC) plus whether the " +
      'authenticated candidate has already attempted or completed it. ' +
      'Drives the dashboard widget.',
  })
  @ApiResponse({ status: 200, type: DailyChallengeStatusDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  getToday(
    @Req() req: AuthenticatedRequest,
  ): Promise<DailyChallengeStatusDto> {
    return this.daily.getTodayStatus(req.auth.sub);
  }

  @Post('today/start')
  @ApiOperation({
    summary: "Start (or resume) the caller's attempt at today's challenge",
    description:
      "Idempotent: returns the candidate's existing attempt row if they've " +
      "already started today, or creates a new PENDING interview tagged " +
      'with today and pre-loaded with the daily question.',
  })
  @ApiResponse({ status: 201, type: InterviewResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  startToday(
    @Req() req: AuthenticatedRequest,
  ): Promise<InterviewResponseDto> {
    return this.daily.startTodayAttempt(req.auth.sub);
  }
}
