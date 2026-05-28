import { ApiProperty } from '@nestjs/swagger';
import {
  CandidatePipelineStatus,
  InterviewCategory,
  SequentialInterviewStatus,
} from '@prisma/client';

export class RecruiterAnalyticsPipelineDto {
  @ApiProperty({ enum: CandidatePipelineStatus })
  status: CandidatePipelineStatus;

  @ApiProperty({ example: 12 })
  count: number;
}

export class RecruiterAnalyticsStageDto {
  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiProperty({ example: 18 })
  total: number;

  @ApiProperty({ example: 14 })
  completed: number;

  @ApiProperty({ example: 78, nullable: true })
  averageScore: number | null;
}

export class RecruiterAnalyticsScoreBucketDto {
  @ApiProperty({ example: '70-84' })
  label: string;

  @ApiProperty({ example: 9 })
  count: number;
}

export class RecruiterAnalyticsStatusDto {
  @ApiProperty({ enum: SequentialInterviewStatus })
  status: SequentialInterviewStatus;

  @ApiProperty({ example: 8 })
  count: number;
}

/**
 * One bucket in the weekly activity time series. `weekStart` is the
 * Monday of an ISO week (UTC). `started` counts interview FLOWS created
 * inside the bucket; `completed` counts flows whose `completedAt` falls
 * inside the bucket; `averageScore` is the mean overallScore across
 * those completions (null when no scored completions in the week).
 */
export class RecruiterAnalyticsWeeklyDto {
  @ApiProperty({ example: '2025-09-01T00:00:00.000Z' })
  weekStart: string;

  @ApiProperty({ example: 7 })
  started: number;

  @ApiProperty({ example: 5 })
  completed: number;

  @ApiProperty({ example: 74, nullable: true })
  averageScore: number | null;
}

export class RecruiterAnalyticsResponseDto {
  @ApiProperty({ example: 8 })
  totalJobs: number;

  @ApiProperty({ example: 5 })
  activeJobs: number;

  @ApiProperty({ example: 1 })
  expiredJobs: number;

  @ApiProperty({ example: 32 })
  totalCandidates: number;

  @ApiProperty({ example: 21 })
  completedCandidates: number;

  @ApiProperty({
    description: 'Completion rate as a percentage from 0 to 100.',
    example: 66,
  })
  completionRate: number;

  @ApiProperty({ example: 76, nullable: true })
  averageScore: number | null;

  @ApiProperty({ type: [RecruiterAnalyticsPipelineDto] })
  pipeline: RecruiterAnalyticsPipelineDto[];

  @ApiProperty({ type: [RecruiterAnalyticsStageDto] })
  stages: RecruiterAnalyticsStageDto[];

  @ApiProperty({ type: [RecruiterAnalyticsScoreBucketDto] })
  scoreBuckets: RecruiterAnalyticsScoreBucketDto[];

  @ApiProperty({ type: [RecruiterAnalyticsStatusDto] })
  interviewStatuses: RecruiterAnalyticsStatusDto[];

  @ApiProperty({
    type: [RecruiterAnalyticsWeeklyDto],
    description:
      'Last 12 ISO weeks of activity (oldest first). Useful for trend ' +
      'charts on the dashboard and per-job detail page.',
  })
  weeklyActivity: RecruiterAnalyticsWeeklyDto[];
}
