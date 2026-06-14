import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AiUsageScenarioKind,
  InterviewContentSource,
  InterviewDifficulty,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

/**
 * One task inside a recruiter-authored AI-usage scenario. Candidates type a
 * response for every task; the evaluator scores prompt framing, iteration and
 * validation from those answers.
 */
export class AiUsageScenarioTaskDto {
  @ApiProperty({
    description: 'Stable task identifier inside the scenario.',
    example: 'initial-prompt',
    maxLength: 80,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  id: string;

  @ApiProperty({
    description: 'Candidate-facing task prompt.',
    example:
      'Write the prompt you would give an AI assistant before it starts changing code.',
    maxLength: 1200,
  })
  @IsString()
  @MinLength(8)
  @MaxLength(1200)
  prompt: string;
}

/**
 * Body for `POST /recruiter/assessment-content/ai-usage-scenarios`.
 * `clerkOrgId`, `createdByUserId`, and `source=AUTHORED` come from the session.
 */
export class CreateAiUsageScenarioDto {
  @ApiProperty({
    example: 'Refactor an unstable interview room',
    maxLength: 160,
  })
  @IsString()
  @MinLength(4)
  @MaxLength(160)
  title: string;

  @ApiProperty({
    description: 'Scenario context shown before the task list.',
    maxLength: 4000,
  })
  @IsString()
  @MinLength(20)
  @MaxLength(4000)
  brief: string;

  @ApiProperty({ enum: AiUsageScenarioKind })
  @IsEnum(AiUsageScenarioKind)
  kind: AiUsageScenarioKind;

  @ApiProperty({ enum: InterviewDifficulty })
  @IsEnum(InterviewDifficulty)
  difficulty: InterviewDifficulty;

  @ApiProperty({ type: [AiUsageScenarioTaskDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => AiUsageScenarioTaskDto)
  tasks: AiUsageScenarioTaskDto[];
}

/** Body for `PATCH /recruiter/assessment-content/ai-usage-scenarios/:id`. */
export class UpdateAiUsageScenarioDto {
  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional({ maxLength: 4000 })
  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(4000)
  brief?: string;

  @ApiPropertyOptional({ enum: AiUsageScenarioKind })
  @IsOptional()
  @IsEnum(AiUsageScenarioKind)
  kind?: AiUsageScenarioKind;

  @ApiPropertyOptional({ enum: InterviewDifficulty })
  @IsOptional()
  @IsEnum(InterviewDifficulty)
  difficulty?: InterviewDifficulty;

  @ApiPropertyOptional({ type: [AiUsageScenarioTaskDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => AiUsageScenarioTaskDto)
  tasks?: AiUsageScenarioTaskDto[];
}

export class AiUsageScenarioResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() clerkOrgId: string | null;
  @ApiPropertyOptional({ nullable: true }) createdByUserId: string | null;
  @ApiProperty() title: string;
  @ApiProperty() brief: string;
  @ApiProperty({ enum: AiUsageScenarioKind }) kind: AiUsageScenarioKind;
  @ApiProperty({ enum: InterviewDifficulty }) difficulty: InterviewDifficulty;
  @ApiProperty({ type: [AiUsageScenarioTaskDto] })
  tasks: AiUsageScenarioTaskDto[];
  @ApiProperty({ enum: InterviewContentSource }) source: InterviewContentSource;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

/** Body for `POST /recruiter/assessment-content/english-mcq-questions`. */
export class CreateEnglishMcqQuestionDto {
  @ApiProperty({
    description: 'Candidate-facing MCQ prompt.',
    example: 'Choose the clearest way to explain a technical trade-off.',
    maxLength: 2000,
  })
  @IsString()
  @MinLength(8)
  @MaxLength(2000)
  prompt: string;

  @ApiProperty({ type: [String], minItems: 2, maxItems: 6 })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(400, { each: true })
  options: string[];

  @ApiProperty({ minimum: 0, maximum: 5, example: 1 })
  @IsInt()
  @Min(0)
  @Max(5)
  correctIndex: number;

  @ApiPropertyOptional({
    description: 'Rubric skill bucket, e.g. Grammar or Technical vocabulary.',
    maxLength: 80,
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  skill?: string;

  @ApiPropertyOptional({ enum: InterviewDifficulty, nullable: true })
  @IsOptional()
  @IsEnum(InterviewDifficulty)
  difficulty?: InterviewDifficulty | null;
}

/** Body for `PATCH /recruiter/assessment-content/english-mcq-questions/:id`. */
export class UpdateEnglishMcqQuestionDto {
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(2000)
  prompt?: string;

  @ApiPropertyOptional({ type: [String], minItems: 2, maxItems: 6 })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(400, { each: true })
  options?: string[];

  @ApiPropertyOptional({ minimum: 0, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5)
  correctIndex?: number;

  @ApiPropertyOptional({ nullable: true, maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  skill?: string | null;

  @ApiPropertyOptional({ enum: InterviewDifficulty, nullable: true })
  @IsOptional()
  @IsEnum(InterviewDifficulty)
  difficulty?: InterviewDifficulty | null;
}

export class EnglishMcqQuestionAuthoringResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() clerkOrgId: string | null;
  @ApiPropertyOptional({ nullable: true }) createdByUserId: string | null;
  @ApiProperty() prompt: string;
  @ApiProperty({ type: [String] }) options: string[];
  @ApiProperty() correctIndex: number;
  @ApiPropertyOptional({ nullable: true }) skill: string | null;
  @ApiPropertyOptional({ enum: InterviewDifficulty, nullable: true })
  difficulty: InterviewDifficulty | null;
  @ApiProperty({ enum: InterviewContentSource }) source: InterviewContentSource;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
