import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { SUPPORTED_LANGUAGES } from '../executor.types';

/**
 * Body for `POST /coding/interviews/:interviewId/hint`.
 *
 * The candidate clicks "Get a hint" → we ship the current state of
 * their editor along with the request so Gemini can tailor the hint
 * to where they actually are (vs giving generic algorithmic advice).
 *
 * `code` is allowed to be empty — early-session hints about how to
 * STRUCTURE the solution are useful too.
 */
export class HintRequestDto {
  @ApiProperty({ description: 'UUID of the CodingProblem.' })
  @IsUUID()
  problemId: string;

  @ApiProperty({
    enum: SUPPORTED_LANGUAGES as unknown as string[],
    description: 'Language slug the candidate is using in the editor.',
  })
  @IsString()
  @IsIn(SUPPORTED_LANGUAGES as unknown as string[])
  language: string;

  @ApiPropertyOptional({
    description:
      'Snapshot of the candidate code at hint-request time. Helps ' +
      'Gemini tailor the hint to where they actually are. Empty is OK.',
  })
  @IsString()
  @MaxLength(50_000)
  code: string;
}

/**
 * Response from `POST /coding/interviews/:interviewId/hint`. Stable
 * shape so the frontend can render hints consistently regardless of
 * which hint number this is.
 */
export class HintResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({
    description:
      '1-indexed ordinal within the (interview, problem) pair. UI uses ' +
      'it to show "Hint 2 of N".',
  })
  hintNumber: number;

  @ApiProperty({ description: 'The one-sentence hint text.' })
  content: string;

  @ApiProperty()
  createdAt: Date;
}
