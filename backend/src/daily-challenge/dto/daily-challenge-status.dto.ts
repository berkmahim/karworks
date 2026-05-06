import { ApiProperty } from '@nestjs/swagger';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  Specialization,
} from '@prisma/client';

/**
 * Returned by `GET /daily-challenge/today`.
 *
 * Bundles today's question with the candidate's status for it so the
 * dashboard widget can render in a single round-trip.
 */
export class DailyChallengeStatusDto {
  @ApiProperty({
    description:
      'UTC calendar date the challenge was issued for, in YYYY-MM-DD form. ' +
      'Anchored to UTC midnight to avoid timezone-skew bugs.',
    example: '2026-04-29',
  })
  date: string;

  @ApiProperty({
    description: 'Verbatim question text the agent will lead with.',
    example:
      "Walk me through how you'd design the data model for a personalised feed at 100M users.",
  })
  question: string;

  @ApiProperty({
    description:
      'Short topic label shown on the dashboard tile ("Backend systems design").',
    example: 'Backend systems design',
  })
  topic: string;

  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiProperty({ enum: Discipline, nullable: true })
  discipline: Discipline | null;

  @ApiProperty({ enum: Specialization, nullable: true })
  specialization: Specialization | null;

  @ApiProperty({ enum: InterviewDifficulty })
  difficulty: InterviewDifficulty;

  @ApiProperty({
    description: 'True if the candidate has any attempt for today (any state).',
  })
  attempted: boolean;

  @ApiProperty({
    description:
      'True if the candidate has finished today and has an evaluation row.',
  })
  completed: boolean;

  @ApiProperty({
    nullable: true,
    description:
      "UUID of the candidate's existing attempt, or null if they haven't started.",
  })
  attemptInterviewId: string | null;
}
