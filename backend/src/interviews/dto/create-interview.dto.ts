import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  Specialization,
} from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

/**
 * DTO for creating a new interview session.
 *
 * `jobId` is optional — candidates can start a generic practice interview
 * without it being linked to a specific job posting.
 * `candidateId` is NOT part of this DTO; it is injected server-side from the
 * authenticated Clerk session to prevent spoofing.
 */
export class CreateInterviewDto {
  @ApiPropertyOptional({
    description:
      'UUID of the JobPosting to interview for. Omit for a generic practice session.',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  jobId?: string;

  @ApiProperty({
    enum: InterviewCategory,
    description:
      'Top-level interview kind. Drives step 0 of the picker. ' +
      'TECHNICAL requires `discipline` + `specialization`; non-technical ' +
      'categories leave them null.',
    example: InterviewCategory.TECHNICAL,
  })
  @IsEnum(InterviewCategory)
  category: InterviewCategory;

  @ApiPropertyOptional({
    enum: Discipline,
    description:
      'Broad area the AI interviewer focuses on (Frontend, Backend, …). ' +
      'Required when `category = TECHNICAL`; ignored otherwise.',
    example: Discipline.BACKEND,
  })
  // ValidateIf returns true → run validators (here: IsEnum). When the predicate
  // is false the field is effectively optional. We deliberately do NOT layer
  // @IsOptional on top — that would make the field optional even when
  // category=TECHNICAL, which is the one case where it's required.
  @ValidateIf(
    (o: CreateInterviewDto) => o.category === InterviewCategory.TECHNICAL,
  )
  @IsEnum(Discipline)
  discipline?: Discipline;

  @ApiPropertyOptional({
    enum: Specialization,
    description:
      'Specific tech / area inside the chosen discipline (React, Java/Spring, …). ' +
      'Required when `category = TECHNICAL`; ignored otherwise.',
    example: Specialization.JAVA_SPRING,
  })
  @ValidateIf(
    (o: CreateInterviewDto) => o.category === InterviewCategory.TECHNICAL,
  )
  @IsEnum(Specialization)
  specialization?: Specialization;

  @ApiProperty({
    enum: InterviewDifficulty,
    description:
      'Difficulty tier. Calibrates question depth and tolerance for vague answers.',
    example: InterviewDifficulty.MID,
  })
  @IsEnum(InterviewDifficulty)
  difficulty: InterviewDifficulty;

  // ── Per-interview overrides ─────────────────────────────────────────────
  // Pre-filled from the candidate's profile on the picker UI but the
  // candidate may adjust them just for this run. When omitted, the dynamic-
  // variable builder falls back to the profile value.

  @ApiPropertyOptional({
    description:
      'Override the candidate role the AI calibrates against (e.g. "Senior Backend Engineer"). Falls back to the profile value when omitted.',
    example: 'Senior Backend Engineer',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  targetRoleOverride?: string;

  @ApiPropertyOptional({
    description:
      'Override the seniority the AI assumes (e.g. "Senior", "Staff"). Falls back to the profile value when omitted.',
    example: 'Senior',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  seniorityOverride?: string;

  @ApiPropertyOptional({
    description:
      'Override the tech stack the AI focuses on for this run. Falls back to the profile value when omitted or empty.',
    type: [String],
    example: ['TypeScript', 'NestJS', 'PostgreSQL'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  techStackOverride?: string[];

  @ApiPropertyOptional({
    description:
      'Override the spoken language for this single session (e.g. "Turkish"). Falls back to the profile value when omitted.',
    example: 'Turkish',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  languageOverride?: string;

  @ApiPropertyOptional({
    description:
      'Optional job description the candidate is preparing for. When ' +
      'present, drives JD-aware plan generation and per-turn probing — ' +
      'the agent biases questions toward skills the JD requires that the ' +
      "CV does not yet evidence. Capped at 8000 chars to fit Gemini's " +
      'context budget plus the rest of the prompt.',
    example:
      'Senior Backend Engineer at Stripe. We need someone who can design payment APIs at scale...',
  })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  targetJobDescription?: string;

  @ApiPropertyOptional({
    description:
      'Candidate-authored guidance for a self-created room, such as focus ' +
      'areas or preferred question style. Ignored for job-linked rooms, ' +
      'where the recruiter posting is authoritative.',
    example:
      'Focus on distributed-systems tradeoffs and ask me to justify decisions with production examples.',
    maxLength: 3000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  customInstructions?: string;
}
