import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  JobVisibility,
  JobWorkMode,
  Specialization,
} from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SUPPORTED_LANGUAGES } from '../../coding-interview/executor.types';

/**
 * The interview stages a recruiter may put on a posting. A subset of
 * `InterviewCategory`; the legacy architecture enum is excluded because the
 * sequential pipeline only orchestrates the recruiter-supported stages below.
 */
export const SUPPORTED_JOB_STAGES: InterviewCategory[] = [
  InterviewCategory.HR,
  InterviewCategory.TECHNICAL,
  InterviewCategory.AI_USAGE,
  InterviewCategory.ENGLISH_PROFICIENCY,
  InterviewCategory.LIVE_CODING,
];

export const JOB_EXPIRATION_PRESETS = ['14d', '30d', '60d', '90d'] as const;

export class ScorecardCriterionDto {
  @ApiProperty({
    description: 'Competency or signal name.',
    example: 'Architecture fundamentals',
    maxLength: 80,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiProperty({
    description: 'What reviewers should look for when scoring this signal.',
    example:
      'Explains tradeoffs, data flow, failure modes, and scaling constraints.',
    maxLength: 600,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(600)
  description: string;

  @ApiProperty({
    description:
      'Relative weight from 0 to 100. The UI displays these as rubric weightings.',
    example: 30,
    minimum: 0,
    maximum: 100,
  })
  @IsNumber()
  @Min(0)
  @Max(100)
  weight: number;

  @ApiPropertyOptional({
    description:
      'When true, a weak signal should trigger manual review even if the total score is acceptable.',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  knockout?: boolean;
}

export class ScorecardTemplateDto {
  @ApiProperty({
    description: 'Human-readable rubric name shown to the recruiter.',
    example: 'Senior Frontend Enterprise Rubric',
    maxLength: 120,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({
    description:
      'Minimum overall score required before a candidate is considered passing.',
    example: 70,
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  passThreshold?: number;

  @ApiPropertyOptional({
    description: 'Minimum score per configured criterion before review.',
    example: 55,
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  minimumCriterionScore?: number;

  @ApiProperty({
    type: [ScorecardCriterionDto],
    description:
      'Weighted hiring signals for this role. These are stored with the posting and versioned as JSON.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ScorecardCriterionDto)
  criteria: ScorecardCriterionDto[];
}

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

  @ApiPropertyOptional({
    description:
      'Candidate-facing company label shown in the public jobs directory.',
    example: 'Supernova Labs',
    maxLength: 160,
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  companyName?: string;

  @ApiPropertyOptional({
    description:
      'Candidate-facing role location label, such as city, region, country, or timezone.',
    example: 'Istanbul, Turkey',
    maxLength: 160,
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @ApiPropertyOptional({
    enum: JobWorkMode,
    description: 'Workplace expectation used for candidate-side filtering.',
    example: JobWorkMode.HYBRID,
  })
  @IsOptional()
  @IsEnum(JobWorkMode)
  workMode?: JobWorkMode;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Searchable role skills, tools, and keywords shown on candidate job cards.',
    example: ['React', 'TypeScript', 'GraphQL'],
    maxItems: 30,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  skills?: string[];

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

  @ApiPropertyOptional({
    enum: JobVisibility,
    description:
      'PUBLIC jobs appear in the candidate job browser. PRIVATE jobs require an email invitation before starting.',
    example: JobVisibility.PUBLIC,
  })
  @IsOptional()
  @IsEnum(JobVisibility)
  visibility?: JobVisibility;

  @ApiProperty({
    enum: SUPPORTED_JOB_STAGES,
    isArray: true,
    description:
      'Interview stages the candidate runs, in flow order. A non-empty ' +
      'subset of { HR, TECHNICAL, AI_USAGE, ENGLISH_PROFICIENCY, LIVE_CODING }.',
    example: [
      InterviewCategory.HR,
      InterviewCategory.TECHNICAL,
      InterviewCategory.AI_USAGE,
    ],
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
    enum: SUPPORTED_LANGUAGES,
    example: 'typescript',
  })
  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_LANGUAGES as unknown as string[])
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

  @ApiPropertyOptional({
    description:
      'Optional ISO timestamp when this posting stops accepting candidates. ' +
      'Null/omitted means no expiry.',
    example: '2026-06-25T12:00:00.000Z',
    nullable: true,
  })
  @IsOptional()
  @IsDateString()
  expiresAt?: string | null;

  @ApiPropertyOptional({
    description:
      'Optional convenience duration. Ignored when expiresAt is provided.',
    enum: JOB_EXPIRATION_PRESETS,
    example: '30d',
  })
  @IsOptional()
  @IsIn(JOB_EXPIRATION_PRESETS)
  expirationPreset?: (typeof JOB_EXPIRATION_PRESETS)[number];

  @ApiPropertyOptional({
    type: ScorecardTemplateDto,
    description:
      'Optional enterprise rubric used to standardize candidate review for this posting.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ScorecardTemplateDto)
  scorecardTemplate?: ScorecardTemplateDto;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Initial allowlist for PRIVATE jobs. Emails are lowercased by the backend and receive the apply link.',
    example: ['candidate@example.com'],
    maxItems: 100,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsEmail({}, { each: true })
  invitedEmails?: string[];
}
