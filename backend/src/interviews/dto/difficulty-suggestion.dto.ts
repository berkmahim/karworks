import { ApiProperty } from '@nestjs/swagger';
import { InterviewDifficulty } from '@prisma/client';

/**
 * DTO returned by `GET /interviews/suggested-difficulty`.
 *
 * Powers the adaptive-difficulty hint on the `/interview/new` picker — the
 * candidate sees both the recommended level and the reason behind it so the
 * suggestion never feels like a black box.
 */
export class DifficultySuggestionDto {
  @ApiProperty({
    enum: InterviewDifficulty,
    description: 'The recommended next difficulty level.',
    example: InterviewDifficulty.ADVANCED,
  })
  suggested: InterviewDifficulty;

  @ApiProperty({
    description:
      'One-sentence explanation surfaced in the UI so the recommendation is transparent.',
    example:
      "Averaging 84/100 across your last 3 INTERMEDIATE sessions. Time to step up to ADVANCED.",
  })
  reason: string;

  @ApiProperty({
    description: 'How many recent evaluated interviews fed into the average.',
    example: 3,
  })
  basedOnCount: number;

  @ApiProperty({
    nullable: true,
    description:
      'Mean overallScore across the considered interviews. Null on cold-start.',
    example: 84,
  })
  averageScore: number | null;

  @ApiProperty({
    enum: InterviewDifficulty,
    nullable: true,
    description:
      "The difficulty of the candidate's most recent evaluated interview. Null on cold-start.",
    example: InterviewDifficulty.INTERMEDIATE,
  })
  previousDifficulty: InterviewDifficulty | null;
}
