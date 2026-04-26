import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { InterviewsService } from './interviews.service';
import { PublicInterviewDto } from './dto/public-interview.dto';

/**
 * Public, unauthenticated read-only endpoint for the LinkedIn share card.
 *
 * The share page (`/share/interview/[id]` on the frontend) and the OG-image
 * generator both fetch this route. We trust the UUID's unguessability — there
 * is no other ACL — so we only ever respond with the strict
 * {@link PublicInterviewDto} whitelist.
 *
 * Throttled aggressively to prevent enumeration attempts against random IDs
 * from being a useful attack surface.
 */
@ApiTags('public-interviews')
@Controller('public/interviews')
export class PublicInterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Get(':id')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Public share-card data for an interview (no auth required)',
    description:
      'Returns ONLY the score + topic + difficulty + timestamp. Used to ' +
      'render the public share page and the dynamic OG image. Returns 404 ' +
      'until the interview has a persisted evaluation.',
  })
  @ApiParam({ name: 'id', description: 'Interview UUID' })
  @ApiResponse({
    status: 200,
    description: 'Public share-card data',
    type: PublicInterviewDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Interview not found or not yet evaluated',
  })
  findPublic(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<PublicInterviewDto> {
    return this.interviewsService.findPublic(id);
  }
}
