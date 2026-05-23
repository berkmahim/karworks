import { ApiProperty } from '@nestjs/swagger';

/**
 * Raw delivery metrics persisted alongside `deliveryScore`. Mirror of the
 * shape produced by `computeDeliveryMetrics()` in the service layer.
 *
 * Declared first because EvaluationResponseDto references it via @ApiProperty
 * decorator, which evaluates at class-decoration time — forward references
 * trigger TS "used before declaration".
 */
export class DeliveryMetricsDto {
  @ApiProperty({ description: '0-100 composite delivery score', example: 78 })
  score: number;

  @ApiProperty({
    description: 'Average candidate words per minute',
    example: 152.4,
  })
  wordsPerMinute: number;

  @ApiProperty({
    description: 'Filler-word density per minute of candidate speech',
    example: 3.2,
  })
  fillerWordsPerMinute: number;

  @ApiProperty({ description: 'Raw filler-word count', example: 7 })
  fillerCount: number;

  @ApiProperty({ description: 'Total candidate words', example: 412 })
  wordCount: number;

  @ApiProperty({
    description: 'Estimated total seconds of candidate speech',
    example: 162,
  })
  candidateSpeakingSecs: number;

  @ApiProperty({
    type: [String],
    description: 'Short, human-readable bullets for the UI',
    example: ['Clear, conversational pace', 'Filler words were rare'],
  })
  notes: string[];
}

/**
 * One per-question coaching entry produced by the evaluator. Same shape as
 * the `QuestionFeedback` interface in `interviews.service.ts`; redeclared
 * here because DTOs are the public contract and we don't want to leak the
 * service-layer type into Swagger docs.
 */
export class QuestionFeedbackDto {
  @ApiProperty({
    description: "The interviewer's question, paraphrased to one sentence",
    example:
      'How do you decide between server and client components in Next.js?',
  })
  question: string;

  @ApiProperty({
    description: 'Faithful 1-2 sentence summary of what the candidate said',
    example:
      'You said server components are for fetching data and client ones are for interactivity, but did not mention rendering boundaries.',
  })
  candidateAnswer: string;

  @ApiProperty({
    description:
      'What was strong, weak, or missing about the answer — written to the candidate',
    example:
      'Your distinction was directionally right but surface-level. You skipped *why* it matters: bundle size, streaming, and where mutations happen.',
  })
  feedback: string;

  @ApiProperty({
    description: 'A model rewrite of how a strong answer would have sounded',
    example:
      "Server components run on the server and never ship JS to the browser, so use them for data fetching, large dependencies, and anything that doesn't need interactivity. Client components opt-in via `'use client'` and are for state, effects, and event handlers — the boundary should be as low in the tree as possible to keep the JS bundle small.",
  })
  suggestedAnswer: string;

  @ApiProperty({
    description:
      'Optional concrete example the candidate could have invoked, often pulled from their own CV. Empty string when nothing obvious fits.',
    example:
      "You could have referenced your AvukatJET migration: the legal-document table was a perfect server-component fit because it's read-heavy and the rows never change after render.",
  })
  exampleToStandOut: string;

  @ApiProperty({
    description: 'Quick at-a-glance rating of the answer',
    enum: ['strong', 'adequate', 'weak'],
    example: 'adequate',
  })
  strength: 'strong' | 'adequate' | 'weak';
}

/**
 * One per-skill radar rating. The interview category fixes the set of
 * skills (HR, Technical and System Design each have their own axes), so
 * candidates who sat the same category are directly comparable — which
 * is what makes the radar chart and the future recruiter-side
 * comparison meaningful.
 */
export class SkillRatingDto {
  @ApiProperty({
    description: 'Competency name — a fixed label for the category.',
    example: 'Communication',
  })
  skill: string;

  @ApiProperty({ description: '0-100 rating for this competency', example: 78 })
  score: number;

  @ApiProperty({
    description: 'One-sentence, second-person justification for the score',
    example:
      'You explained your reasoning clearly but tended to over-qualify simple points.',
  })
  summary: string;
}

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

  @ApiProperty({
    type: [QuestionFeedbackDto],
    nullable: true,
    description:
      'Per-question coaching feedback walking the transcript turn-by-turn. ' +
      'Each entry contains the question, what the candidate said, what was ' +
      'wrong/right, a model rewrite, and an optional concrete example to ' +
      'stand out. Null on legacy rows produced before this field existed.',
  })
  questionFeedback: QuestionFeedbackDto[] | null;

  @ApiProperty({
    nullable: true,
    description:
      'Delivery score 0-100 — how the candidate said it (pacing + filler ' +
      'density), independent of what they said. Null on legacy rows.',
    example: 78,
  })
  deliveryScore: number | null;

  @ApiProperty({
    type: DeliveryMetricsDto,
    nullable: true,
    description:
      'Raw delivery breakdown: words-per-minute, filler density, total ' +
      'speaking time, and human-readable notes. Null on legacy rows.',
  })
  deliveryMetrics: DeliveryMetricsDto | null;

  @ApiProperty({
    type: [SkillRatingDto],
    nullable: true,
    description:
      'Per-skill radar ratings — one entry per fixed competency for the ' +
      "interview's category. Powers the skill radar chart on the " +
      'scorecard. Null on legacy rows produced before this field existed.',
  })
  skillRatings: SkillRatingDto[] | null;

  @ApiProperty({ example: '2026-04-16T12:00:00.000Z' })
  createdAt: Date;
}
