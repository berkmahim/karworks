import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewDifficulty,
  Specialization,
} from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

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
