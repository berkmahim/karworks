import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { SUPPORTED_LANGUAGES } from '../executor.types';

/**
 * Request body for `POST /coding/interviews/:interviewId/run` and
 * `/submit`.
 *
 * `isFinal` is the only difference between Run and Submit — Run hits
 * visible test cases, Submit hits everything. We use the same DTO for
 * both endpoints to keep the contract uniform; the controller routes
 * based on URL path, not body shape.
 */
export class RunSubmissionDto {
  @ApiProperty({
    description: 'UUID of the CodingProblem the candidate is solving.',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  problemId: string;

  @ApiProperty({
    description:
      'Language slug, lowercase. The controller is case-insensitive on ' +
      'input but persists the lowercase form.',
    enum: SUPPORTED_LANGUAGES as unknown as string[],
    example: 'javascript',
  })
  @IsString()
  @IsIn(SUPPORTED_LANGUAGES as unknown as string[], {
    message: `language must be one of: ${SUPPORTED_LANGUAGES.join(', ')}`,
  })
  language: string;

  @ApiProperty({
    description: 'Verbatim code from the editor.',
    example:
      'function solution(nums, target) {\n  // ... your code here\n}\n',
  })
  @IsString()
  // 1 char min so we don't silently submit an empty editor; 50KB cap so
  // a paste of an entire repo can't blow up the executor payload.
  @MinLength(1)
  @MaxLength(50_000)
  code: string;

  @ApiProperty({
    description:
      'true → "Submit" (all test cases, locks in for the evaluator). ' +
      'false → "Run" (visible cases only, fast feedback).',
    example: false,
  })
  @IsBoolean()
  isFinal: boolean;
}
