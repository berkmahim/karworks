import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * One transcript turn surfaced to the replay UI.
 *
 * `time_in_call_secs` matches the timestamp ElevenLabs returns for that
 * turn — the player uses it as the seek-to point on the audio scrubber.
 */
export class ReplayTurnDto {
  @ApiProperty({
    enum: ['agent', 'user'],
    description:
      "Which side spoke this turn. 'user' is the candidate; 'agent' is the AI interviewer.",
  })
  role: 'agent' | 'user' | (string & {});

  @ApiPropertyOptional({
    description: 'Spoken text for the turn. Null on rare malformed turns.',
  })
  message: string | null;

  @ApiPropertyOptional({
    description:
      'Seconds-from-call-start when this turn began. Drives the scrubber.',
  })
  timeInCallSecs: number | null;
}

/**
 * Response shape for `GET /interviews/:id/replay`.
 *
 * The replay page consumes both the transcript timeline AND the existing
 * QuestionFeedback so it can interleave turns with coaching annotations.
 * We deliberately don't duplicate evaluation data here — the page fetches
 * `/interviews/:id/evaluation` separately and joins them client-side.
 */
export class ReplayResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  interviewId: string;

  @ApiProperty({ description: 'ElevenLabs conversation id for audio download' })
  conversationId: string;

  @ApiProperty({
    type: [ReplayTurnDto],
    description: 'Ordered list of turns reconstructed from ElevenLabs.',
  })
  turns: ReplayTurnDto[];

  @ApiProperty({
    description:
      'Total seconds in the call (max time_in_call_secs across turns). Used ' +
      "as a fallback when the audio element's `duration` isn't yet known.",
    example: 612,
  })
  durationSecs: number;
}
