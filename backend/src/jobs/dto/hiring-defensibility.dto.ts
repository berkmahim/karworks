import { ApiProperty } from '@nestjs/swagger';

export class DefensibilityGroupStatsDto {
  @ApiProperty({ description: 'Candidates in this decision group.' })
  count: number;

  @ApiProperty({ description: 'Of those, how many have an evidence score.' })
  scoredCount: number;

  @ApiProperty({ nullable: true })
  mean: number | null;

  @ApiProperty({ nullable: true })
  median: number | null;

  @ApiProperty({ nullable: true })
  min: number | null;

  @ApiProperty({ nullable: true })
  max: number | null;
}

export class DefensibilitySeparationDto {
  @ApiProperty({
    nullable: true,
    description:
      'median(advanced) − median(rejected). Higher means decisions track scores; null when not computable.',
  })
  value: number | null;

  @ApiProperty({
    enum: ['strong', 'moderate', 'weak', 'inverted', 'insufficient'],
  })
  label: 'strong' | 'moderate' | 'weak' | 'inverted' | 'insufficient';
}

export class DefensibilityCoverageDto {
  @ApiProperty({ description: 'Candidates with a terminal decision.' })
  decided: number;

  @ApiProperty({ description: '…of those, how many were scored.' })
  decidedWithScore: number;

  @ApiProperty({ description: 'Share of decisions backed by a score (0–100).' })
  rate: number;
}

export class DefensibilityInversionDto {
  @ApiProperty()
  sequentialInterviewId: string;

  @ApiProperty()
  candidateLabel: string;

  @ApiProperty({ nullable: true })
  jobTitle: string | null;

  @ApiProperty()
  score: number;

  @ApiProperty({ enum: ['advanced', 'rejected'] })
  decision: 'advanced' | 'rejected';

  @ApiProperty({
    enum: ['rejected-high', 'advanced-low'],
    description:
      'rejected-high = rejected at/above the advanced median; advanced-low = advanced at/below the rejected median.',
  })
  kind: 'rejected-high' | 'advanced-low';
}

export class HiringDefensibilityResponseDto {
  @ApiProperty({ type: DefensibilityGroupStatsDto })
  advanced: DefensibilityGroupStatsDto;

  @ApiProperty({ type: DefensibilityGroupStatsDto })
  rejected: DefensibilityGroupStatsDto;

  @ApiProperty({ type: DefensibilityGroupStatsDto })
  pending: DefensibilityGroupStatsDto;

  @ApiProperty({ type: DefensibilitySeparationDto })
  separation: DefensibilitySeparationDto;

  @ApiProperty({ type: DefensibilityCoverageDto })
  coverage: DefensibilityCoverageDto;

  @ApiProperty({
    type: [DefensibilityInversionDto],
    description:
      'Decisions that contradict the score evidence — each should carry a documented human rationale.',
  })
  inversions: DefensibilityInversionDto[];
}
