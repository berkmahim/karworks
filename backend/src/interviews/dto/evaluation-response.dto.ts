import { ApiProperty } from '@nestjs/swagger';

/**
 * DTO for the Deep Evaluation Scorecard response.
 *
 * This is the signature artefact of the platform — it surfaces not only raw
 * scores but the *delta* between what the candidate claimed on their CV and
 * what they actually demonstrated in the interview.
 */
export class EvaluationResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  interviewId: string;

  @ApiProperty({ description: 'CV strength score (0-100)', example: 82 })
  cvScore: number;

  @ApiProperty({
    description: 'In-interview performance score (0-100)',
    example: 74,
  })
  interviewScore: number;

  @ApiProperty({ description: 'Weighted overall score (0-100)', example: 77 })
  overallScore: number;

  @ApiProperty({
    type: [String],
    example: ['Strong systems thinking', 'Clear communication'],
  })
  pros: string[];

  @ApiProperty({
    type: [String],
    example: ['Limited production debugging stories'],
  })
  cons: string[];

  @ApiProperty({
    type: [String],
    description: 'Gaps between CV claims and interview reality',
    example: ['Claimed Next.js expert but struggled to explain hydration'],
  })
  cvDiscrepancies: string[];

  @ApiProperty({
    type: [String],
    description: 'Positive signals that the CV did not capture',
    example: ['Exceptional at clarifying ambiguous requirements'],
  })
  hiddenStrengths: string[];

  @ApiProperty({ description: 'Narrative feedback summarising the evaluation' })
  detailedFeedback: string;

  @ApiProperty({ example: '2026-04-16T12:00:00.000Z' })
  createdAt: Date;
}
