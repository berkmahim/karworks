import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewDifficulty,
  Specialization,
} from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { SUPPORTED_LANGUAGES } from '../../coding-interview/executor.types';

/**
 * Body for `POST /sequential-interviews`.
 *
 * Carries the SHARED context that propagates to all three child stages:
 *   - JD: every stage will see this in its dynamic variables.
 *   - difficulty: every stage is calibrated to the same seniority bar.
 *
 * Per-stage settings (e.g. tech-stack override on the technical stage)
 * are not exposed at the sequential level for v1 — keep the surface
 * small. If the candidate wants different settings per stage they can
 * fall back to the standalone /interview/new flow.
 */
export class CreateSequentialInterviewDto {
  @ApiProperty({
    enum: InterviewDifficulty,
    description:
      'Seniority bar applied to every stage. Drives the voice plan ' +
      'generator on the technical stage and the problem selector on ' +
      'the coding stage.',
    example: InterviewDifficulty.MID,
  })
  @IsEnum(InterviewDifficulty)
  difficulty: InterviewDifficulty;

  @ApiPropertyOptional({
    description:
      'Optional job description shared across all three stages. ' +
      'Stored verbatim; the agent prompt only ever reads the first ' +
      '1500 chars.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  targetJobDescription?: string;

  @ApiPropertyOptional({
    description:
      'Candidate-authored guidance shared by every stage in this self-serve ' +
      'pipeline. Recruiter-created job pipelines do not accept this override.',
    example:
      'Challenge me on leadership tradeoffs and require concrete examples from my own work.',
    maxLength: 3000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  customInstructions?: string;

  @ApiPropertyOptional({
    description:
      'Spoken language to conduct every voice stage in (HR + ' +
      'Technical). Persisted as `languageOverride` on each voice ' +
      "child Interview. Falls back to the candidate's profile " +
      'interviewLanguage when omitted.',
    example: 'Turkish',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  languageOverride?: string;

  @ApiPropertyOptional({
    description:
      'Preferred programming language for the coding stage. The ' +
      'editor opens in this language when the candidate enters the ' +
      'coding room. Falls back to JavaScript when omitted.',
    enum: SUPPORTED_LANGUAGES,
    example: 'python',
  })
  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_LANGUAGES as unknown as string[])
  codingLanguage?: string;

  // Optional per-stage hints for the technical stage. Power-user knobs;
  // skip them and the plan generator picks topics from JD + CV.
  @ApiPropertyOptional({
    enum: Discipline,
    description:
      "Optional discipline hint for the technical stage's plan " +
      'generator. Ignored on HR / coding stages.',
  })
  @IsOptional()
  @IsEnum(Discipline)
  discipline?: Discipline;

  @ApiPropertyOptional({
    enum: Specialization,
    description:
      "Optional specialization hint for the technical stage's plan " +
      'generator. Ignored on HR / coding stages.',
  })
  @IsOptional()
  @IsEnum(Specialization)
  specialization?: Specialization;
}
