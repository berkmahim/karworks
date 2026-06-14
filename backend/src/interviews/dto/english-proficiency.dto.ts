import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InterviewDifficulty } from '@prisma/client';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class EnglishMcqQuestionDto {
  @ApiProperty({ example: 'curated-english-b2-tradeoff' })
  id: string;

  @ApiProperty({
    example: 'Choose the clearest way to explain a technical trade-off.',
  })
  prompt: string;

  @ApiProperty({ type: [String] })
  options: string[];

  @ApiPropertyOptional({ example: 'Technical vocabulary' })
  skill: string | null;

  @ApiPropertyOptional({ enum: InterviewDifficulty })
  difficulty: InterviewDifficulty | null;
}

export class EnglishMcqQuestionSetDto {
  @ApiProperty({ type: [EnglishMcqQuestionDto] })
  questions: EnglishMcqQuestionDto[];
}

export class EnglishAnswerDto {
  @ApiProperty({ example: 'curated-english-b2-tradeoff' })
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  questionId: string;

  @ApiProperty({ example: 1, minimum: 0, maximum: 5 })
  @IsInt()
  @Min(0)
  @Max(5)
  selectedIndex: number;
}

export class SubmitEnglishMcqDto {
  @ApiProperty({ type: [EnglishAnswerDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => EnglishAnswerDto)
  answers: EnglishAnswerDto[];
}

export class EnglishMcqResultDto {
  @ApiProperty()
  questionId: string;

  @ApiProperty()
  prompt: string;

  @ApiProperty()
  selectedIndex: number;

  @ApiProperty()
  correctIndex: number;

  @ApiProperty()
  correct: boolean;

  @ApiPropertyOptional()
  skill: string | null;
}

export class EnglishMcqAttemptResponseDto {
  @ApiProperty()
  score: number;

  @ApiProperty()
  correctCount: number;

  @ApiProperty()
  totalCount: number;

  @ApiProperty({ type: [EnglishMcqResultDto] })
  results: EnglishMcqResultDto[];
}
