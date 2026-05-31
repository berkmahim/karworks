import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PerTestResultDto } from './run-result.dto';
import { CodingIntegritySignalsDto } from './integrity-signals.dto';

/**
 * One radar-axis rating for a coding submission. Declared before
 * `CodeReviewDto` so the `type:` forward reference inside it resolves
 * at class-decoration time.
 */
export class CodingSkillRatingDto {
  @ApiProperty({ description: 'Competency name.', example: 'Correctness' })
  skill: string;

  @ApiProperty({
    description: '0-100 rating for this competency.',
    example: 82,
  })
  score: number;

  @ApiProperty({
    description: 'One-sentence, second-person justification for the score.',
    example: 'Your solution passed every test, including the hidden ones.',
  })
  summary: string;
}

/**
 * AI code-review block. Mirrors the shape produced by
 * `CodingCodeReviewService.reviewCode` so the response is just a typed
 * passthrough.
 *
 * Declared FIRST (before the parent results DTO) so the `type:`
 * forward references inside the parent resolve at compile time. The
 * same gotcha bit us on RunSubmissionDto/BehaviorEventDto earlier —
 * NestJS Swagger evaluates decorator metadata at class-init time,
 * which is before TypeScript's natural hoisting helps.
 */
export class CodeReviewDto {
  @ApiProperty({
    description: '2-3 sentence executive summary — the page leads with this.',
  })
  summary: string;

  @ApiProperty({ type: [String] })
  strengths: string[];

  @ApiProperty({ type: [String] })
  weaknesses: string[];

  @ApiProperty({
    type: [String],
    description: 'Alternative approaches the candidate could have taken.',
  })
  alternativeApproaches: string[];

  @ApiProperty({
    description: 'Plain-English big-O analysis of the candidate solution.',
  })
  bigOAnalysis: string;

  @ApiProperty({
    enum: ['excellent', 'good', 'adequate', 'needs_work'],
  })
  codeQualityRating: 'excellent' | 'good' | 'adequate' | 'needs_work';

  @ApiProperty({
    type: [CodingSkillRatingDto],
    description:
      'Per-skill radar ratings for this submission — powers the coding ' +
      'scorecard radar chart. Empty/absent on reviews cached before this ' +
      'field existed.',
  })
  skillRatings: CodingSkillRatingDto[];
}

export class HintHistoryItemDto {
  @ApiProperty()
  hintNumber: number;

  @ApiProperty()
  content: string;

  @ApiProperty()
  createdAt: Date;
}

/**
 * Outbound DTO for `GET /coding/interviews/:interviewId/results/:problemId`.
 *
 * Returns everything the coding-results page needs in one round-trip:
 *   - the candidate's final code (read-only Monaco)
 *   - per-test breakdown
 *   - cached AI code review (if any — page may trigger generation
 *     separately if null)
 *   - hint history
 *
 * Returns 404 when the candidate has run but never submitted —
 * "results" only exist for isFinal submissions.
 */
export class CodingResultsDto {
  @ApiProperty()
  submissionId: string;

  @ApiProperty({
    description: "The candidate's submitted source verbatim.",
  })
  code: string;

  @ApiProperty()
  language: string;

  @ApiProperty()
  passedCount: number;

  @ApiProperty()
  totalCount: number;

  @ApiProperty()
  totalRuntimeMs: number;

  @ApiPropertyOptional()
  totalMemoryKb: number | null;

  @ApiProperty({ type: [PerTestResultDto] })
  perTestResults: PerTestResultDto[];

  @ApiPropertyOptional({
    type: CodeReviewDto,
    description:
      'Cached AI code review for this submission. Null when no review ' +
      'has been generated yet — frontend triggers POST /review to ' +
      'create one.',
  })
  codeReview: CodeReviewDto | null;

  @ApiProperty({
    type: [HintHistoryItemDto],
    description: 'Hints the candidate consumed for this problem.',
  })
  hints: HintHistoryItemDto[];

  @ApiProperty({
    type: CodingIntegritySignalsDto,
    description:
      'Candidate-visible integrity summary derived from paste, focus-loss, and tab-switch telemetry.',
  })
  integrity: CodingIntegritySignalsDto;

  @ApiProperty()
  createdAt: Date;
}
