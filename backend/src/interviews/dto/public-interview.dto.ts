import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewDifficulty,
  Specialization,
} from '@prisma/client';

/**
 * Outbound DTO for the public-share endpoint. Strict whitelist — exposes
 * only the fields needed to render the share card and generate the OG image.
 *
 * Never include CV text, weaknesses, red flags, transcripts, or candidate
 * identifiers. The share URL is publicly accessible by design — anyone with
 * a valid interview UUID can read the contents of this DTO without auth.
 */
export class PublicInterviewDto {
  @ApiProperty({ description: 'Interview UUID' })
  id: string;

  @ApiProperty({
    description: 'Weighted overall score (0-100)',
    example: 87,
  })
  overallScore: number;

  @ApiProperty({
    description: 'CV sub-score (0-100)',
    example: 82,
  })
  cvScore: number;

  @ApiProperty({
    description: 'Live-interview sub-score (0-100)',
    example: 91,
  })
  interviewScore: number;

  @ApiPropertyOptional({
    enum: Discipline,
    description: 'Broad discipline chosen at session start.',
  })
  discipline?: Discipline | null;

  @ApiPropertyOptional({
    enum: Specialization,
    description: 'Specific specialization chosen at session start.',
  })
  specialization?: Specialization | null;

  @ApiPropertyOptional({
    enum: InterviewDifficulty,
    description: 'Difficulty tier chosen at session start.',
  })
  difficulty?: InterviewDifficulty | null;

  @ApiProperty({
    description: 'ISO timestamp the evaluation was produced',
    example: '2026-04-25T10:00:00.000Z',
  })
  evaluatedAt: Date;
}
