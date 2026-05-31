import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Query params for candidate copilot summary reads. */
export class RecruiterCopilotCandidateQueryDto {
  @ApiPropertyOptional({
    description:
      'When true, bypasses the cached summary and asks Gemini again.',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  regenerate?: boolean;
}

/** One advisory Copilot candidate summary. */
export class RecruiterCandidateCopilotResponseDto {
  @ApiProperty()
  sequentialInterviewId: string;

  @ApiProperty({
    description:
      'Short decision-support summary. Advisory only; never an automated hiring decision.',
  })
  summary: string;

  @ApiProperty({ type: [String] })
  strengths: string[];

  @ApiProperty({ type: [String] })
  risks: string[];

  @ApiProperty({
    description:
      'Recommended next recruiter action such as shortlist, review manually, or reject.',
  })
  recommendation: string;

  @ApiProperty({
    description:
      'True when a deterministic fallback was used because the AI provider was unavailable or malformed.',
  })
  fallback: boolean;

  @ApiProperty()
  generatedAt: Date;
}

/** Query params for job-level shortlist generation. */
export class RecruiterJobShortlistQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: 25,
    default: 10,
    description: 'Maximum number of ranked candidates to return.',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(25)
  limit?: number;
}

/** One ranked candidate in a job shortlist. */
export class RecruiterShortlistCandidateDto {
  @ApiProperty({ example: 1 })
  rank: number;

  @ApiProperty()
  sequentialInterviewId: string;

  @ApiProperty()
  candidateLabel: string;

  @ApiPropertyOptional({ nullable: true, example: 84 })
  overallScore: number | null;

  @ApiProperty()
  rationale: string;
}

/** Advisory job-level shortlist returned by Recruiter Copilot. */
export class RecruiterJobShortlistResponseDto {
  @ApiProperty()
  jobId: string;

  @ApiProperty()
  generatedAt: Date;

  @ApiProperty({
    description: 'High-level note on how to read the shortlist. Advisory only.',
  })
  note: string;

  @ApiProperty({
    description:
      'True when a deterministic fallback ranking was used instead of Gemini.',
  })
  fallback: boolean;

  @ApiProperty({ type: [RecruiterShortlistCandidateDto] })
  ranked: RecruiterShortlistCandidateDto[];
}
