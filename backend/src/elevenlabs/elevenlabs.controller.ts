import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { ElevenlabsService } from './elevenlabs.service';

/** Response shape returned to the client. */
class SignedUrlResponseDto {
  signedUrl: string;
}

/**
 * ElevenlabsController exposes the token endpoint used by the interview room
 * to bootstrap a WebRTC session with ElevenLabs Conversational AI.
 *
 * The actual xi-api-key never leaves the backend. The client receives only a
 * short-lived signed URL scoped to a single conversation session.
 */
@ApiTags('elevenlabs')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('elevenlabs')
export class ElevenlabsController {
  constructor(private readonly elevenlabsService: ElevenlabsService) {}

  @Get('token')
  @ApiOperation({
    summary: 'Get a signed ElevenLabs Conversational AI session URL',
    description:
      'Returns a short-lived signed URL for the given agent. ' +
      'The client passes this URL directly to the @elevenlabs/react SDK — ' +
      'the xi-api-key is never exposed to the browser.',
  })
  @ApiQuery({
    name: 'agentId',
    required: true,
    description: 'ElevenLabs agent ID',
    example: 'agent_abc123',
  })
  @ApiResponse({
    status: 200,
    description: 'Signed URL successfully retrieved',
    type: SignedUrlResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 500,
    description: 'ElevenLabs API error or missing config',
  })
  async getToken(
    @Query('agentId') agentId: string,
  ): Promise<SignedUrlResponseDto> {
    const signedUrl = await this.elevenlabsService.getSignedUrl(agentId);
    return { signedUrl };
  }
}
