import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewCategory,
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

  @ApiProperty({
    enum: InterviewCategory,
    description:
      'Top-level interview kind (Technical, Live Coding, HR). Drives the ' +
      'label and accent shown on the public share card.',
  })
  category: InterviewCategory;

  @ApiPropertyOptional({
    enum: Discipline,
    description:
      'Broad discipline chosen at session start. Null when category is not ' +
      'TECHNICAL.',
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
