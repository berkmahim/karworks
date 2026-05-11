import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * One row in the test-results panel. Stable shape regardless of whether
 * the case was visible or hidden — the service redacts `actual` /
 * `expected` for hidden cases before returning.
 */
export class PerTestResultDto {
  @ApiProperty()
  testId: string;

  @ApiProperty({ description: '1-indexed display ordinal' })
  ordinal: number;

  @ApiProperty({
    description:
      "Whether the test case was hidden from the candidate. Hidden cases " +
      "still report pass/fail, but never reveal input/expected.",
  })
  isHidden: boolean;

  @ApiProperty()
  passed: boolean;

  @ApiPropertyOptional({
    description:
      "Candidate's actual return value, JSON-stringified. Null on hidden cases.",
  })
  actual: string | null;

  @ApiPropertyOptional({
    description:
      'Expected return value, JSON-stringified. Null on hidden cases.',
  })
  expected: string | null;

  @ApiPropertyOptional({
    description:
      'Truncated stack trace when the candidate code threw. Null on a clean run.',
  })
  error: string | null;

  @ApiProperty({ description: 'Per-test runtime in ms (from the harness).' })
  runtimeMs: number;
}

/**
 * Top-level error block — present when the run failed before per-test
 * execution started (compile error, time limit hit on the whole batch,
 * etc.). The UI shows this as a single banner above the per-test list.
 */
export class TopLevelErrorDto {
  @ApiProperty({
    enum: [
      'compile_error',
      'time_limit',
      'runtime_error',
      'harness_error',
      'internal_error',
    ],
  })
  kind:
    | 'compile_error'
    | 'time_limit'
    | 'runtime_error'
    | 'harness_error'
    | 'internal_error';

  @ApiProperty({ description: 'Human-readable error message for the UI.' })
  message: string;
}

/**
 * Outbound DTO for `POST /coding/interviews/:id/run` and `/submit`.
 *
 * The shape is identical between Run and Submit — only the test set
 * differs (visible-only vs all). The frontend renders the same
 * test-results panel for both.
 */
export class RunResultDto {
  @ApiProperty({ description: 'UUID of the persisted CodingSubmission row.' })
  submissionId: string;

  @ApiProperty()
  passedCount: number;

  @ApiProperty()
  totalCount: number;

  @ApiProperty({ description: 'Sum of per-test runtime in ms.' })
  totalRuntimeMs: number;

  @ApiPropertyOptional({ description: 'Peak memory in KB. Null when unknown.' })
  totalMemoryKb: number | null;

  @ApiPropertyOptional({
    type: TopLevelErrorDto,
    description: 'Single failure that prevented per-test execution.',
  })
  topLevelError: TopLevelErrorDto | null;

  @ApiProperty({
    type: [PerTestResultDto],
    description: 'One row per attempted test.',
  })
  perTest: PerTestResultDto[];
}
