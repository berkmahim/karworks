import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  Specialization,
} from '@prisma/client';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * The interview stages a recruiter may put on a posting. A subset of
 * `InterviewCategory` — SYSTEM_DESIGN is excluded because the sequential
 * pipeline only orchestrates HR / Technical / Live Coding stages.
 */
export const SUPPORTED_JOB_STAGES: InterviewCategory[] = [
  InterviewCategory.HR,
  InterviewCategory.TECHNICAL,
  InterviewCategory.LIVE_CODING,
];

/**
 * Body for `POST /jobs`. The recruiter authors the posting; `clerkOrgId` and
 * `createdByUserId` are taken from the authenticated session, never the body.
 */
export class CreateJobDto {
  @ApiProperty({
    description: 'Job/position title shown to candidates on the apply link.',
    example: 'Senior Frontend Engineer',
    maxLength: 200,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title: string;

  @ApiProperty({
    description:
      'Job description. Propagated to every stage; the agent prompt reads ' +
      'the first ~1500 chars.',
    maxLength: 8000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  description: string;

  @ApiProperty({
    enum: InterviewDifficulty,
    description: 'Seniority bar applied to every configured stage.',
    example: InterviewDifficulty.SENIOR,
  })
  @IsEnum(InterviewDifficulty)
  seniority: InterviewDifficulty;

  @ApiProperty({
    enum: SUPPORTED_JOB_STAGES,
    isArray: true,
    description:
      'Interview stages the candidate runs, in flow order. A non-empty ' +
      'subset of { HR, TECHNICAL, LIVE_CODING }.',
    example: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(SUPPORTED_JOB_STAGES, { each: true })
  stages: InterviewCategory[];

  @ApiPropertyOptional({
    enum: Discipline,
    description:
      "Optional discipline hint for the TECHNICAL stage's plan generator.",
  })
  @IsOptional()
  @IsEnum(Discipline)
  discipline?: Discipline;

  @ApiPropertyOptional({
    enum: Specialization,
    description:
      "Optional specialization hint for the TECHNICAL stage's plan generator.",
  })
  @IsOptional()
  @IsEnum(Specialization)
  specialization?: Specialization;

  @ApiPropertyOptional({
    description: 'Editor language for the LIVE_CODING stage.',
    enum: ['javascript', 'typescript', 'python'],
    example: 'typescript',
  })
  @IsOptional()
  @IsString()
  @IsIn(['javascript', 'typescript', 'python'])
  codingLanguage?: string;

  @ApiPropertyOptional({
    description: 'Spoken language for the voice stages (HR + Technical).',
    example: 'English',
    maxLength: 40,
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  language?: string;
}
