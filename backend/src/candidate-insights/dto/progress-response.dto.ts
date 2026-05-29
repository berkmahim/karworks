import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InterviewCategory, InterviewDifficulty } from '@prisma/client';

/** One evaluated interview as a point on the candidate progress timeline. */
export class ProgressPointDto {
  @ApiProperty({ description: 'Interview UUID (deep-link to its scorecard).' })
  interviewId: string;

  @ApiProperty({ description: 'ISO timestamp the interview was created.' })
  date: string;

  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiPropertyOptional({ enum: InterviewDifficulty, nullable: true })
  difficulty: InterviewDifficulty | null;

  @ApiProperty({ description: 'CV score 0-100.' })
  cvScore: number;

  @ApiProperty({ description: 'Interview score 0-100.' })
  interviewScore: number;

  @ApiProperty({ description: 'Weighted overall score 0-100.' })
  overallScore: number;

  @ApiPropertyOptional({
    description: 'Delivery score 0-100 (null on legacy rows).',
    nullable: true,
  })
  deliveryScore: number | null;
}

/** Roll-up stats across every evaluated interview. */
export class ProgressSummaryDto {
  @ApiProperty({ description: 'Total evaluated interviews.' })
  totalEvaluated: number;

  @ApiProperty({ description: 'Average overall score across all sessions.' })
  averageOverall: number;

  @ApiProperty({ description: 'Best overall score achieved.' })
  bestOverall: number;

  @ApiProperty({ description: 'Most recent overall score.' })
  latestOverall: number;

  @ApiProperty({ description: 'First-ever overall score.' })
  firstOverall: number;

  @ApiProperty({
    description: 'latestOverall minus firstOverall (can be negative).',
  })
  trend: number;

  @ApiProperty({
    description: 'Direction of the trend.',
    enum: ['up', 'down', 'flat'],
  })
  trendDirection: 'up' | 'down' | 'flat';
}

/** Per-category aggregate for the progress dashboard. */
export class ProgressCategoryDto {
  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiProperty({ description: 'Evaluated interviews in this category.' })
  count: number;

  @ApiProperty({ description: 'Average overall score in this category.' })
  averageOverall: number;
}

/** Response for `GET /candidate-insights/progress`. */
export class ProgressResponseDto {
  @ApiProperty({ type: [ProgressPointDto] })
  timeline: ProgressPointDto[];

  @ApiPropertyOptional({ type: ProgressSummaryDto, nullable: true })
  summary: ProgressSummaryDto | null;

  @ApiProperty({ type: [ProgressCategoryDto] })
  categories: ProgressCategoryDto[];
}
