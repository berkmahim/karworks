import {
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { InterviewsService } from './interviews.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { InterviewResponseDto } from './dto/interview-response.dto';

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
      'Returns the interview UUID which becomes the WebSocket room ID for audio streaming. ' +
      'Optionally links the session to a specific job posting.',
  })
  @ApiResponse({
    status: 201,
    description: 'Interview session created — returns the session UUID',
    type: InterviewResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation error (invalid jobId format)' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateInterviewDto,
  ): Promise<InterviewResponseDto> {
    return this.interviewsService.create(req.auth.sub, dto);
  }
}
