import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InterviewCategory, InterviewDifficulty } from '@prisma/client';

export class LearningLoopDrillDto {
  @ApiProperty({ description: 'Skill or competency this drill targets.' })
  skill: string;

  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiProperty({
    enum: ['focus', 'developing', 'strong'],
    description: 'Priority bucket inherited from the skill-gap tracker.',
  })
  priority: 'focus' | 'developing' | 'strong';

  @ApiProperty({ description: 'Candidate-facing drill prompt.' })
  prompt: string;

  @ApiProperty({ description: 'Concrete practice exercise.' })
  exercise: string;

  @ApiProperty({ description: 'Expected time investment in minutes.' })
  estimatedMinutes: number;

  @ApiPropertyOptional({
    description: 'Scorecard to reopen while doing this drill.',
    nullable: true,
  })
  linkedInterviewId: string | null;
}

export class RepeatInterviewRecommendationDto {
  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiProperty({ enum: InterviewDifficulty })
  difficulty: InterviewDifficulty;

  @ApiProperty({
    description: 'What the next interview should deliberately test.',
  })
  target: string;

  @ApiProperty({ description: 'Why this retry is the recommended next move.' })
  reason: string;

  @ApiPropertyOptional({
    description: 'Most relevant previous interview for context.',
    nullable: true,
  })
  sourceInterviewId: string | null;
}

export class LearningLoopResponseDto {
  @ApiProperty({ description: 'Plain-English headline for the next loop.' })
  summary: string;

  @ApiProperty({
    enum: ['start', 'needs_focus', 'improving', 'ready'],
    description: 'Readiness bucket the UI can style.',
  })
  readiness: 'start' | 'needs_focus' | 'improving' | 'ready';

  @ApiProperty({ type: [LearningLoopDrillDto] })
  drills: LearningLoopDrillDto[];

  @ApiProperty({
    type: [String],
    description: 'Ordered prep roadmap for the coming week.',
  })
  weeklyRoadmap: string[];

  @ApiProperty({ type: RepeatInterviewRecommendationDto })
  repeatInterview: RepeatInterviewRecommendationDto;
}
