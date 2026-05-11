import { ApiProperty } from '@nestjs/swagger';
import { InterviewDifficulty } from '@prisma/client';

/**
 * One example test pair shown verbatim in the problem statement (input,
 * expected output, optional explanation). Stored as `Json` server-side;
 * we materialise it into a typed DTO for the client.
 */
export class CodingProblemExampleDto {
  @ApiProperty({ description: 'Human-readable input text' })
  input: string;

  @ApiProperty({ description: 'Expected output text' })
  output: string;

  @ApiProperty({
    description: 'Optional one-sentence explanation rendered under the example',
    required: false,
  })
  explanation?: string;
}

/**
 * Visible test case sent to the candidate. Excludes hidden cases entirely
 * — we don't even tell the client they exist beyond "you have N hidden
 * cases" via `hiddenTestCount`.
 */
export class VisibleTestCaseDto {
  @ApiProperty({ description: 'Stable id (matches CodingProblemTestCase.id)' })
  id: string;

  @ApiProperty({ description: '1-indexed display ordinal' })
  ordinal: number;

  @ApiProperty({
    description: 'JSON-encoded args passed to the candidate function',
    type: 'array',
    items: {},
  })
  input: unknown[];

  @ApiProperty({
    description: 'JSON-encoded expected return value',
  })
  expected: unknown;
}

/**
 * Outbound DTO for `GET /coding/problems/:id`.
 */
export class CodingProblemDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;

  @ApiProperty({ example: 'two-sum' })
  slug: string;

  @ApiProperty({ example: 'Two Sum' })
  title: string;

  @ApiProperty({ enum: InterviewDifficulty })
  difficulty: InterviewDifficulty;

  @ApiProperty({
    type: [String],
    description: 'Topic clusters used by the plan generator and listings.',
  })
  topics: string[];

  @ApiProperty({ description: 'Markdown problem statement.' })
  description: string;

  @ApiProperty({
    type: [String],
    description: 'Bullet-list constraints shown under the examples.',
  })
  constraints: string[];

  @ApiProperty({
    type: [CodingProblemExampleDto],
    description: 'Examples printed in the problem statement.',
  })
  examples: CodingProblemExampleDto[];

  @ApiProperty({
    description:
      'Per-language starter code. Object keyed by language slug ' +
      '(e.g. "javascript", "python") — values are the boilerplate the ' +
      'editor pre-fills.',
    type: 'object',
    additionalProperties: { type: 'string' },
  })
  starterCode: Record<string, string>;

  @ApiProperty({
    type: [VisibleTestCaseDto],
    description: 'Test cases the candidate may inspect / re-run.',
  })
  visibleTestCases: VisibleTestCaseDto[];

  @ApiProperty({
    description:
      'Number of hidden cases the submission is graded against — input ' +
      'never disclosed.',
    example: 7,
  })
  hiddenTestCount: number;
}
