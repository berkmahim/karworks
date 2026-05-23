import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  Specialization,
} from '@prisma/client';

/**
 * Dashboard row item for a candidate's past interview.
 * Pulls just enough evaluation signal to render a scorecard tile without
 * forcing the client to make N+1 round-trips for every interview.
 */
export class InterviewListItemDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;

  @ApiProperty({ enum: InterviewStatus, example: InterviewStatus.COMPLETED })
  status: InterviewStatus;

  @ApiProperty({ example: '2026-04-16T12:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({
    description: 'True when an evaluation scorecard exists for this interview',
  })
  hasEvaluation: boolean;

  @ApiPropertyOptional({
    description: 'Weighted overall score (0-100) if evaluated',
    example: 77,
  })
  overallScore?: number | null;

  @ApiPropertyOptional({
    description: 'CV score (0-100) if evaluated',
    example: 82,
  })
  cvScore?: number | null;

  @ApiPropertyOptional({
    description: 'Interview score (0-100) if evaluated',
    example: 74,
  })
  interviewScore?: number | null;

  @ApiProperty({
    enum: InterviewCategory,
    description:
      'Top-level interview kind. The dashboard uses this to pick what label ' +
      'to render in the topic column.',
  })
  category: InterviewCategory;

  @ApiPropertyOptional({
    enum: Discipline,
    description:
      'Discipline chosen at session start. Null when category is not TECHNICAL.',
  })
  discipline?: Discipline | null;

  @ApiPropertyOptional({
    enum: Specialization,
    description:
      'Specialization chosen at session start. Null for legacy sessions.',
  })
  specialization?: Specialization | null;

  @ApiPropertyOptional({
    enum: InterviewDifficulty,
    description: 'Difficulty tier chosen at session start.',
  })
  difficulty?: InterviewDifficulty | null;
}
