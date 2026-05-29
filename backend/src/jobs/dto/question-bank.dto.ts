import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InterviewCategory, InterviewDifficulty } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Body for `POST /recruiter/question-bank`. A reusable interview question owned
 * by the organization. `clerkOrgId`/`createdByUserId` come from the session.
 */
export class CreateQuestionBankItemDto {
  @ApiProperty({
    description: 'The interview question / prompt text.',
    example: 'Walk me through how you would design a rate limiter.',
    maxLength: 2000,
  })
  @IsString()
  @MinLength(4)
  @MaxLength(2000)
  prompt: string;

  @ApiProperty({
    enum: InterviewCategory,
    description: 'Which interview stage this question belongs to.',
    example: InterviewCategory.TECHNICAL,
  })
  @IsEnum(InterviewCategory)
  category: InterviewCategory;

  @ApiPropertyOptional({
    enum: InterviewDifficulty,
    description: 'Optional seniority bar this question targets.',
  })
  @IsOptional()
  @IsEnum(InterviewDifficulty)
  difficulty?: InterviewDifficulty;

  @ApiPropertyOptional({
    type: [String],
    description: 'Free-form tags for filtering.',
    example: ['system-design', 'backend'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags?: string[];

  @ApiPropertyOptional({
    description:
      'Reviewer guidance / ideal-answer notes. Never shown to candidates.',
    maxLength: 4000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string;
}

/**
 * Body for `PATCH /recruiter/question-bank/:id`. Every field optional; `notes`
 * accepts `null` to clear it.
 */
export class UpdateQuestionBankItemDto {
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(2000)
  prompt?: string;

  @ApiPropertyOptional({ enum: InterviewCategory })
  @IsOptional()
  @IsEnum(InterviewCategory)
  category?: InterviewCategory;

  @ApiPropertyOptional({ enum: InterviewDifficulty, nullable: true })
  @IsOptional()
  @IsEnum(InterviewDifficulty)
  difficulty?: InterviewDifficulty | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags?: string[];

  @ApiPropertyOptional({ nullable: true, maxLength: 4000 })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string | null;
}

/**
 * Query for `GET /recruiter/question-bank`. Optional stage filter + free-text
 * search across prompt/tags.
 */
export class QuestionBankQueryDto {
  @ApiPropertyOptional({
    enum: InterviewCategory,
    description: 'Filter to a single interview stage.',
  })
  @IsOptional()
  @IsEnum(InterviewCategory)
  category?: InterviewCategory;

  @ApiPropertyOptional({
    description: 'Case-insensitive substring match on the prompt.',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

export class QuestionBankItemResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() prompt: string;
  @ApiProperty({ enum: InterviewCategory }) category: InterviewCategory;
  @ApiPropertyOptional({ enum: InterviewDifficulty, nullable: true })
  difficulty: InterviewDifficulty | null;
  @ApiProperty({ type: [String] }) tags: string[];
  @ApiPropertyOptional({ nullable: true }) notes: string | null;
  @ApiProperty() createdByUserId: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
