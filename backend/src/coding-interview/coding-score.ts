/**
 * Aggregate a candidate's live-coding submissions into a single 0-100
 * score for an interview.
 *
 * The scoring contract is intentionally simple:
 *
 *   1. Only **final** submissions (`isFinal === true`) count. "Run"
 *      presses are exploratory and should never affect the score.
 *   2. For each problem the candidate solved, take the **latest**
 *      isFinal submission. Re-submits are encouraged — we don't want
 *      to penalise iteration by averaging a candidate's wrong first
 *      attempt with their correct second one.
 *   3. Score per problem = `passedCount / totalCount * 100`. Returns
 *      0 when totalCount is 0 (defensive — we should never seed a
 *      problem with no test cases, but we don't want a divide-by-zero
 *      either).
 *   4. Interview score = arithmetic mean across the per-problem scores.
 *      Different problems may carry different test-case counts but we
 *      treat each problem as equally weighted — sessions usually
 *      assign one or two problems anyway, and weighting by test count
 *      would let a candidate boost their score by picking the
 *      problem with more tests.
 *
 * Returns `null` when there are no final submissions yet — that signal
 * means "interview hasn't been scored" (vs zero, which would mean
 * "scored badly"). Callers MUST distinguish the two.
 */

export interface CodingScoreInput {
  problemId: string;
  passedCount: number;
  totalCount: number;
  isFinal: boolean;
  createdAt: Date;
}

export function computeCodingScore(
  submissions: CodingScoreInput[],
): number | null {
  // Group by problem, keep the latest final submission per problem.
  // The `byProblem` map shape lets us iterate in deterministic order
  // for tests; we don't care about ordering for the average itself.
  const latestFinalByProblem = new Map<string, CodingScoreInput>();
  for (const s of submissions) {
    if (!s.isFinal) continue;
    const existing = latestFinalByProblem.get(s.problemId);
    if (!existing || s.createdAt > existing.createdAt) {
      latestFinalByProblem.set(s.problemId, s);
    }
  }

  if (latestFinalByProblem.size === 0) return null;

  let sum = 0;
  for (const s of latestFinalByProblem.values()) {
    const pct =
      s.totalCount > 0 ? (s.passedCount / s.totalCount) * 100 : 0;
    sum += pct;
  }
  return Math.round(sum / latestFinalByProblem.size);
}
