import { ApiProperty } from '@nestjs/swagger';

export class LearningPlanTaskDto {
  @ApiProperty({ example: 'Rewrite your weakest answer using STAR structure.' })
  title: string;

  @ApiProperty({
    example:
      'Use the original question, write a tighter answer, then compare it with the suggested answer.',
  })
  description: string;

  @ApiProperty({ example: 'question-feedback' })
  source: string;
}

export class LearningPlanDayDto {
  @ApiProperty({ example: 1 })
  day: number;

  @ApiProperty({ example: 'Repair the weakest answer' })
  focus: string;

  @ApiProperty({ type: [LearningPlanTaskDto] })
  tasks: LearningPlanTaskDto[];
}

export class LearningPlanResponseDto {
  @ApiProperty({ example: '3f3b4e87-4d1b-4ef9-a9e7-43e157c74441' })
  interviewId: string;

  @ApiProperty({ example: 'React frontend readiness sprint' })
  title: string;

  @ApiProperty({
    example:
      'A 7-day plan generated from your interview scorecard, delivery metrics, and skill ratings.',
  })
  summary: string;

  @ApiProperty({ type: [String], example: ['System reasoning', 'Specificity'] })
  priorityAreas: string[];

  @ApiProperty({ type: [LearningPlanDayDto] })
  days: LearningPlanDayDto[];
}
