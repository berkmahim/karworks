import { ApiProperty } from '@nestjs/swagger';
import { InterviewCategory } from '@prisma/client';

/**
 * One tracked competency. A "gap" is a skill whose average score sits below
 * the focus threshold; "strength" is one at or above it. Trend compares the
 * latest observed score with the earliest so the candidate can see movement.
 */
export class SkillGapDto {
  @ApiProperty({ description: 'Skill / competency axis name.' })
  skill: string;

  @ApiProperty({
    enum: InterviewCategory,
    description: 'Interview category the axis belongs to.',
  })
  category: InterviewCategory;

  @ApiProperty({ description: 'Average score across all sessions, 0-100.' })
  averageScore: number;

  @ApiProperty({ description: 'Most recent observed score, 0-100.' })
  latestScore: number;

  @ApiProperty({ description: 'Number of sessions that scored this axis.' })
  sessionCount: number;

  @ApiProperty({
    description: 'latestScore minus earliest observed score (can be negative).',
  })
  trend: number;

  @ApiProperty({
    description: 'Bucket the UI groups by.',
    enum: ['focus', 'developing', 'strong'],
  })
  priority: 'focus' | 'developing' | 'strong';

  @ApiProperty({ description: 'One-line, actionable next step for this axis.' })
  actionHint: string;
}

/** Response for `GET /candidate-insights/skill-gaps`. */
export class SkillGapResponseDto {
  @ApiProperty({
    type: [SkillGapDto],
    description: 'Weakest axes first — the candidate growth priorities.',
  })
  gaps: SkillGapDto[];

  @ApiProperty({
    type: [SkillGapDto],
    description: 'Strongest axes (score >= the strength threshold).',
  })
  strengths: SkillGapDto[];

  @ApiProperty({
    description:
      'Interview UUID whose learning plan best targets the current gaps ' +
      '(the most recent evaluated interview). Null when none exists.',
    nullable: true,
  })
  focusInterviewId: string | null;

  @ApiProperty({ description: 'Human-readable headline for the tracker.' })
  summary: string;
}
