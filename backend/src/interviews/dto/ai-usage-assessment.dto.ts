import { ApiProperty } from '@nestjs/swagger';
import { AiUsageScenarioKind, InterviewDifficulty } from '@prisma/client';
import {
  ArrayMinSize,
  IsArray,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class AiUsageTaskDto {
  @ApiProperty({ example: 'context' })
  id: string;

  @ApiProperty({
    example:
      'Write the initial prompt with context, constraints, and expected output.',
  })
  prompt: string;
}

export class AiUsageScenarioDto {
  @ApiProperty({ example: 'curated-ai-usage-mvp-prompt' })
  id: string;

  @ApiProperty({ example: 'MVP prompt for a recruiter dashboard' })
  title: string;

  @ApiProperty({
    example:
      'Guide an AI coding assistant to build a recruiter dashboard with candidate evidence.',
  })
  brief: string;

  @ApiProperty({ enum: AiUsageScenarioKind })
  kind: AiUsageScenarioKind;

  @ApiProperty({ enum: InterviewDifficulty })
  difficulty: InterviewDifficulty;

  @ApiProperty({ type: [AiUsageTaskDto] })
  tasks: AiUsageTaskDto[];
}

export class AiUsageResponseDto {
  @ApiProperty({ example: 'context' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  taskId: string;

  @ApiProperty({
    example:
      'You are helping build a recruiter dashboard. First inspect the existing routes...',
  })
  @IsString()
  @MinLength(20)
  @MaxLength(8000)
  response: string;
}

export class SubmitAiUsageAssessmentDto {
  @ApiProperty({ type: [AiUsageResponseDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AiUsageResponseDto)
  responses: AiUsageResponseDto[];
}
