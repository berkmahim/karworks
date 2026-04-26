import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/**
 * DTO for triggering the Deep Evaluation pipeline on a finished interview.
 *
 * The `conversationId` is obtained on the frontend via `conversation.getId()`
 * from the ElevenLabs React SDK once the session is established, and passed
 * back here so the backend can fetch the full transcript directly from the
 * ElevenLabs API (not from the browser).
 */
export class EvaluateInterviewDto {
  @ApiProperty({
    description:
      'ElevenLabs conversation ID returned by `conversation.getId()`',
    example: 'conv_01h8z0mfw6ekpv1q4p7q8xg3k9',
  })
  @IsString()
  @IsNotEmpty()
  conversationId: string;
}
