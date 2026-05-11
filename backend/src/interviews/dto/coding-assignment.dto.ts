import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shape for `POST /interviews/:id/coding/auto-assign`.
 *
 * Just the problem-id list — the picker chains a separate
 * `GET /coding/problems/:id` call to fetch the full problem statement
 * once the candidate lands on the coding page. Keeping this endpoint
 * lean lets the entry flow stay snappy and avoids returning a payload
 * the picker doesn't need.
 */
export class CodingAssignmentDto {
  @ApiProperty({
    type: [String],
    description:
      'UUIDs of the CodingProblem rows assigned to this interview, in ' +
      'order. Phase A returns a single id; Phase B may return 1-3.',
    example: ['550e8400-e29b-41d4-a716-446655440000'],
  })
  problemIds: string[];
}
