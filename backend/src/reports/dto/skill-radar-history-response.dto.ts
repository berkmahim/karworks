import { ApiProperty } from '@nestjs/swagger';

/**
 * One axis of a career-level skill radar — a competency averaged across
 * every interview of a given category in the candidate's history.
 */
export class SkillRadarAxisDto {
  @ApiProperty({ description: 'Competency name.', example: 'Communication' })
  skill: string;

  @ApiProperty({
    description: 'Average score (0-100) across all matching sessions.',
    example: 76,
  })
  averageScore: number;

  @ApiProperty({
    description: 'Number of sessions that contributed to this axis.',
    example: 3,
  })
  sessionCount: number;
}

/**
 * Career-level skill radar history, bucketed by interview category. Each
 * bucket is the cross-session average of that category's fixed radar
 * axes. Empty arrays for categories the candidate has never attempted —
 * the frontend hides empty radars rather than rendering a flat line.
 */
export class SkillRadarHistoryResponseDto {
  @ApiProperty({
    type: [SkillRadarAxisDto],
    description: 'HR / behavioural interviews.',
  })
  hr: SkillRadarAxisDto[];

  @ApiProperty({
    type: [SkillRadarAxisDto],
    description: 'Technical voice interviews.',
  })
  technical: SkillRadarAxisDto[];

  @ApiProperty({
    type: [SkillRadarAxisDto],
    description: 'System Design interviews.',
  })
  systemDesign: SkillRadarAxisDto[];

  @ApiProperty({
    type: [SkillRadarAxisDto],
    description: 'Live-coding sessions (final submissions only).',
  })
  coding: SkillRadarAxisDto[];
}
