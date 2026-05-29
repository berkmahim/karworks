import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  Specialization,
} from '@prisma/client';
import {
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SUPPORTED_LANGUAGES } from '../../coding-interview/executor.types';
import { ScorecardTemplateDto, SUPPORTED_JOB_STAGES } from './create-job.dto';

/**
 * Body for `POST /recruiter/job-templates`. A blueprint a recruiter reuses when
 * authoring postings. Only `name` is required; every other field is an optional
 * default the create-job form merges in. `clerkOrgId`/`createdByUserId` come
 * from the session, never the body.
 */
export class CreateJobTemplateDto {
  @ApiProperty({
    description: 'Recruiter-facing template name.',
    example: 'Senior Frontend (EU)',
    maxLength: 120,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({
    description: 'Default job title to pre-fill.',
    example: 'Senior Frontend Engineer',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    description: 'Default job description to pre-fill.',
    maxLength: 8000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  description?: string;

  @ApiPropertyOptional({
    enum: InterviewDifficulty,
    description: 'Default seniority bar.',
  })
  @IsOptional()
  @IsEnum(InterviewDifficulty)
  seniority?: InterviewDifficulty;

  @ApiPropertyOptional({
    enum: SUPPORTED_JOB_STAGES,
    isArray: true,
    description:
      'Default interview stages, a subset of { HR, TECHNICAL, LIVE_CODING }.',
    example: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(SUPPORTED_JOB_STAGES, { each: true })
  stages?: InterviewCategory[];

  @ApiPropertyOptional({
    enum: Discipline,
    description: 'Default discipline hint.',
  })
  @IsOptional()
  @IsEnum(Discipline)
  discipline?: Discipline;

  @ApiPropertyOptional({
    enum: Specialization,
    description: 'Default specialization hint.',
  })
  @IsOptional()
  @IsEnum(Specialization)
  specialization?: Specialization;

  @ApiPropertyOptional({
    description: 'Default editor language for the LIVE_CODING stage.',
    enum: SUPPORTED_LANGUAGES,
    example: 'typescript',
  })
  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_LANGUAGES as unknown as string[])
  codingLanguage?: string;

  @ApiPropertyOptional({
    description: 'Default spoken language for the voice stages.',
    example: 'English',
    maxLength: 40,
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  language?: string;

  @ApiPropertyOptional({
    type: ScorecardTemplateDto,
    description: 'Optional enterprise rubric captured with the template.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ScorecardTemplateDto)
  scorecardTemplate?: ScorecardTemplateDto;
}

/**
 * Body for `PATCH /recruiter/job-templates/:id`. Every field is optional;
 * `stages`/`scorecardTemplate` accept `null` to clear them.
 */
export class UpdateJobTemplateDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 8000 })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  description?: string | null;

  @ApiPropertyOptional({ enum: InterviewDifficulty, nullable: true })
  @IsOptional()
  @IsEnum(InterviewDifficulty)
  seniority?: InterviewDifficulty | null;

  @ApiPropertyOptional({
    enum: SUPPORTED_JOB_STAGES,
    isArray: true,
    nullable: true,
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(SUPPORTED_JOB_STAGES, { each: true })
  stages?: InterviewCategory[] | null;

  @ApiPropertyOptional({ enum: Discipline, nullable: true })
  @IsOptional()
  @IsEnum(Discipline)
  discipline?: Discipline | null;

  @ApiPropertyOptional({ enum: Specialization, nullable: true })
  @IsOptional()
  @IsEnum(Specialization)
  specialization?: Specialization | null;

  @ApiPropertyOptional({ enum: SUPPORTED_LANGUAGES, nullable: true })
  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_LANGUAGES as unknown as string[])
  codingLanguage?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 40 })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  language?: string | null;

  @ApiPropertyOptional({ type: ScorecardTemplateDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => ScorecardTemplateDto)
  scorecardTemplate?: ScorecardTemplateDto | null;
}

export class JobTemplateResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ nullable: true }) title: string | null;
  @ApiPropertyOptional({ nullable: true }) description: string | null;
  @ApiPropertyOptional({ enum: InterviewDifficulty, nullable: true })
  seniority: InterviewDifficulty | null;
  @ApiProperty({ enum: InterviewCategory, isArray: true })
  stages: InterviewCategory[];
  @ApiPropertyOptional({ enum: Discipline, nullable: true })
  discipline: Discipline | null;
  @ApiPropertyOptional({ enum: Specialization, nullable: true })
  specialization: Specialization | null;
  @ApiPropertyOptional({ nullable: true }) codingLanguage: string | null;
  @ApiPropertyOptional({ nullable: true }) language: string | null;
  @ApiPropertyOptional({
    type: ScorecardTemplateDto,
    nullable: true,
    description: 'Captured rubric, or null when the template has none.',
  })
  scorecardTemplate: ScorecardTemplateDto | null;
  @ApiProperty() createdByUserId: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
