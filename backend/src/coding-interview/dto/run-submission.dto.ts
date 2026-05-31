import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { SUPPORTED_LANGUAGES } from '../executor.types';

/**
 * One behavioural event captured by the editor. Three kinds for v1:
 *   - `paste` — the candidate pasted into the editor. `chars` records
 *     how many characters landed.
 *   - `blur`  — the editor lost focus. `durationMs` records how long
 *     focus was elsewhere before returning.
 *   - `tabswitch` — the document was hidden while the coding room was open.
 *
 * No strict class-validator decorators on the fields here — the
 * payload is persisted as `Json?` in Postgres and consumed by the
 * recruiter dashboard. Spending validation cycles on it would only
 * earn us a confusing 400 when an older client ships an unknown
 * event shape; we'd rather store it and reason about it later.
 *
 * Declared BEFORE `RunSubmissionDto` so the `type: [BehaviorEventDto]`
 * forward reference inside that class resolves at compile time.
 */
export class BehaviorEventDto {
  @ApiPropertyOptional({ enum: ['paste', 'blur', 'tabswitch'] })
  type?: 'paste' | 'blur' | 'tabswitch';

  @ApiPropertyOptional({
    description: 'Unix milliseconds when the event happened (Date.now()).',
  })
  at?: number;

  @ApiPropertyOptional({
    description: 'For paste events: number of characters pasted.',
  })
  chars?: number;

  @ApiPropertyOptional({
    description: 'For blur events: milliseconds the window was unfocused.',
  })
  durationMs?: number;

  @ApiPropertyOptional({
    description: 'Language slug active in the editor at event time.',
  })
  language?: string;
}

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
    example: 'function solution(nums, target) {\n  // ... your code here\n}\n',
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

  @ApiPropertyOptional({
    description:
      'Optional behavioural signal collected by the editor: paste + ' +
      'window-blur + tab-switch events during the session. Persisted as-is on the ' +
      'CodingSubmission row for later surfacing on the recruiter ' +
      "dashboard. NOT used by automated cheat detection in v1 — it's " +
      'just observability. Frontend may omit entirely. Capped at ' +
      '1000 events per submission.',
    type: [BehaviorEventDto],
    maxItems: 1000,
  })
  @IsOptional()
  @IsArray()
  // A real coding session produces at most a few dozen events; 1000
  // is far above any legitimate use. The cap is purely a DB-bloat
  // guard — without it a malicious or buggy client could ship an
  // unbounded array straight into the CodingSubmission Json column.
  @ArrayMaxSize(1000)
  behaviorEvents?: BehaviorEventDto[];
}
