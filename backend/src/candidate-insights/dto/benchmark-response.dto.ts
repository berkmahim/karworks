import { ApiProperty } from '@nestjs/swagger';

export class BenchmarkMetricDto {
  @ApiProperty({ example: 'Overall score' })
  label: string;

  @ApiProperty({ example: 79 })
  candidateScore: number;

  @ApiProperty({ example: 71 })
  cohortAverage: number;

  @ApiProperty({ example: 68 })
  percentile: number;

  @ApiProperty({ example: 12 })
  cohortSize: number;
}

export class BenchmarkResponseDto {
  @ApiProperty({ example: 'TECHNICAL' })
  category: string;

  @ApiProperty({ example: 'MID' })
  difficulty: string;

  @ApiProperty({ type: [BenchmarkMetricDto] })
  metrics: BenchmarkMetricDto[];

  @ApiProperty({
    type: [String],
    example: ['Your overall score is above the current MID technical cohort.'],
  })
  insights: string[];
}
