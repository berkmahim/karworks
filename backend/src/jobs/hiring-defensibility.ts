import { CandidatePipelineStatus } from '@prisma/client';

/**
 * Defensible-hiring analytics — PURE functions (no Prisma, no Nest), so the
 * statistics that back a hiring-decision audit are unit-testable in isolation
 * and kept out of the jobs.service god-file.
 *
 * The thesis: a hiring decision is *defensible* when it tracks the evidence.
 * These functions quantify that — do the candidates a team advanced actually
 * score higher than the ones it rejected, were decisions made on evidence at
 * all, and which specific decisions contradict the scores (and therefore need
 * a documented human rationale).
 */

/** Terminal-ish decision buckets used for the alignment analysis. */
export type DecisionGroup = 'advanced' | 'rejected' | 'pending';

/** A candidate run reduced to just the decision + the evidence score. */
export interface DecisionRow {
  /** sequentialInterviewId — lets callers re-attach full identity. */
  id: string;
  overallScore: number | null;
  pipelineStatus: CandidatePipelineStatus;
}

export interface ScoreStats {
  /** Candidates in the group (scored or not). */
  count: number;
  /** Candidates in the group that have an overall score. */
  scoredCount: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

export type SeparationLabel =
  | 'strong'
  | 'moderate'
  | 'weak'
  | 'inverted'
  | 'insufficient';

export interface SeparationResult {
  /** median(advanced) − median(rejected); null when not computable. */
  value: number | null;
  label: SeparationLabel;
}

export interface CoverageResult {
  /** Candidates with a terminal decision (advanced or rejected). */
  decided: number;
  /** …of those, how many have an evidence score. */
  decidedWithScore: number;
  /** Share of decisions backed by a score, 0–100. */
  rate: number;
}

/** A single decision that runs against the score evidence. */
export interface DecisionInversion {
  id: string;
  score: number;
  decision: DecisionGroup;
  /**
   * - `rejected-high`: rejected at/above the median advanced score.
   * - `advanced-low`: advanced at/below the median rejected score.
   */
  kind: 'rejected-high' | 'advanced-low';
}

export interface HiringDefensibilityResult {
  groups: {
    advanced: ScoreStats;
    rejected: ScoreStats;
    pending: ScoreStats;
  };
  separation: SeparationResult;
  coverage: CoverageResult;
  /** Decisions that contradict the evidence — surfaced for documentation. */
  inversions: DecisionInversion[];
}

/** Map a pipeline status to its defensibility bucket. */
export function decisionGroupFor(
  status: CandidatePipelineStatus,
): DecisionGroup {
  switch (status) {
    case CandidatePipelineStatus.ADVANCED:
    case CandidatePipelineStatus.HIRED:
      return 'advanced';
    case CandidatePipelineStatus.REJECTED:
      return 'rejected';
    case CandidatePipelineStatus.NEW:
    case CandidatePipelineStatus.SHORTLISTED:
      return 'pending';
  }
}

/** Median of a numeric list. Empty → null. Does not mutate the input. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/** Summary stats for one group. `count` includes unscored rows. */
export function scoreStats(count: number, scores: number[]): ScoreStats {
  if (scores.length === 0) {
    return {
      count,
      scoredCount: 0,
      mean: null,
      median: null,
      min: null,
      max: null,
    };
  }
  const sum = scores.reduce((acc, s) => acc + s, 0);
  return {
    count,
    scoredCount: scores.length,
    mean: Math.round(sum / scores.length),
    median: Math.round(median(scores) as number),
    min: Math.min(...scores),
    max: Math.max(...scores),
  };
}

function separationLabel(value: number | null): SeparationLabel {
  if (value === null) return 'insufficient';
  if (value < 0) return 'inverted';
  if (value < 5) return 'weak';
  if (value < 15) return 'moderate';
  return 'strong';
}

/**
 * Compute the full defensibility picture for one org (or one job). All inputs
 * are already org-scoped by the caller.
 */
export function computeDefensibility(
  rows: DecisionRow[],
): HiringDefensibilityResult {
  const byGroup: Record<DecisionGroup, DecisionRow[]> = {
    advanced: [],
    rejected: [],
    pending: [],
  };
  for (const row of rows) {
    byGroup[decisionGroupFor(row.pipelineStatus)].push(row);
  }

  const scoresOf = (group: DecisionGroup): number[] =>
    byGroup[group]
      .map((r) => r.overallScore)
      .filter((s): s is number => s !== null);

  const advancedScores = scoresOf('advanced');
  const rejectedScores = scoresOf('rejected');

  const groups = {
    advanced: scoreStats(byGroup.advanced.length, advancedScores),
    rejected: scoreStats(byGroup.rejected.length, rejectedScores),
    pending: scoreStats(byGroup.pending.length, scoresOf('pending')),
  };

  // Separation needs at least two scored candidates on each side to be
  // meaningful (a single point isn't a distribution).
  const canSeparate = advancedScores.length >= 2 && rejectedScores.length >= 2;
  const separationValue = canSeparate
    ? Math.round(
        (median(advancedScores) as number) - (median(rejectedScores) as number),
      )
    : null;

  // Inversions: decisions that contradict the score evidence. Only computed
  // when both medians exist, so a single outlier can't fabricate a contradiction.
  const advancedMedian = groups.advanced.median;
  const rejectedMedian = groups.rejected.median;
  const inversions: DecisionInversion[] = [];
  if (advancedMedian !== null && rejectedMedian !== null) {
    for (const row of byGroup.rejected) {
      if (row.overallScore !== null && row.overallScore >= advancedMedian) {
        inversions.push({
          id: row.id,
          score: row.overallScore,
          decision: 'rejected',
          kind: 'rejected-high',
        });
      }
    }
    for (const row of byGroup.advanced) {
      if (row.overallScore !== null && row.overallScore <= rejectedMedian) {
        inversions.push({
          id: row.id,
          score: row.overallScore,
          decision: 'advanced',
          kind: 'advanced-low',
        });
      }
    }
  }
  inversions.sort((a, b) => b.score - a.score);

  const decided = byGroup.advanced.length + byGroup.rejected.length;
  const decidedWithScore = advancedScores.length + rejectedScores.length;

  return {
    groups,
    separation: {
      value: separationValue,
      label: separationLabel(separationValue),
    },
    coverage: {
      decided,
      decidedWithScore,
      rate: decided > 0 ? Math.round((decidedWithScore / decided) * 100) : 0,
    },
    inversions,
  };
}
