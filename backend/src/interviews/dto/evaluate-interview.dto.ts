import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

/**
 * DTO for queueing the Deep Evaluation pipeline on a finished interview.
 *
 * The `conversationId` is obtained on the frontend via `conversation.getId()`
 * from the ElevenLabs React SDK once the session is established, and passed
 * back here so the backend can fetch the full transcript directly from the
 * ElevenLabs API (not from the browser).
 *
 * It is OPTIONAL because the "Retry evaluation" path re-posts without a body:
 * the conversationId was already persisted on the interview on the first
 * attempt, so the backend falls back to the stored value.
 */
export class EvaluateInterviewDto {
  @ApiPropertyOptional({
    description:
      'ElevenLabs conversation ID returned by `conversation.getId()`. Omit on ' +
      'retry — the backend reuses the conversationId persisted on the first try.',
    example: 'conv_01h8z0mfw6ekpv1q4p7q8xg3k9',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  conversationId?: string;
}
