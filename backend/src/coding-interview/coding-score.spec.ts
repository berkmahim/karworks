import { computeCodingScore } from './coding-score';

const t = (
  problemId: string,
  passedCount: number,
  totalCount: number,
  isFinal: boolean,
  createdAt: Date,
) => ({ problemId, passedCount, totalCount, isFinal, createdAt });

describe('computeCodingScore', () => {
  it('returns null when there are no submissions at all', () => {
    expect(computeCodingScore([])).toBeNull();
  });

  it('returns null when every submission is a Run (no isFinal=true)', () => {
    // Critical contract: "Run" presses must never push the score down.
    // A candidate who only experimented should be unscored, not zero.
    const subs = [
      t('p1', 0, 10, false, new Date('2026-05-12T00:00:00Z')),
      t('p1', 5, 10, false, new Date('2026-05-12T00:01:00Z')),
    ];
    expect(computeCodingScore(subs)).toBeNull();
  });

  it('scores 100 for a perfect final submission', () => {
    const subs = [t('p1', 10, 10, true, new Date('2026-05-12T00:00:00Z'))];
    expect(computeCodingScore(subs)).toBe(100);
  });

  it('scores 0 for a final submission that passes nothing', () => {
    // 0 is a legitimate score here — the candidate did submit, they
    // just failed every test. Different from `null` (didn\'t submit).
    const subs = [t('p1', 0, 10, true, new Date('2026-05-12T00:00:00Z'))];
    expect(computeCodingScore(subs)).toBe(0);
  });

  it('uses the LATEST final submission per problem (re-submits win)', () => {
    // First final = 30%, second final = 90%. Candidate iterated and
    // improved; their score should reflect the improvement.
    const subs = [
      t('p1', 3, 10, true, new Date('2026-05-12T00:00:00Z')),
      t('p1', 9, 10, true, new Date('2026-05-12T00:05:00Z')),
    ];
    expect(computeCodingScore(subs)).toBe(90);
  });

  it('ignores Run submissions even when they\'re newer than the latest final', () => {
    // Candidate submitted a working solution, then experimented with a
    // refactor that broke it (Run) without re-submitting. Score stays
    // at the last good submit.
    const subs = [
      t('p1', 10, 10, true, new Date('2026-05-12T00:00:00Z')),
      t('p1', 4, 10, false, new Date('2026-05-12T00:10:00Z')),
    ];
    expect(computeCodingScore(subs)).toBe(100);
  });

  it('averages across multiple problems (equal weight per problem)', () => {
    // Even though p1 has 10 tests and p2 has 4, we don\'t weight by
    // test count — that would let a candidate boost their score by
    // picking the higher-test-count problem.
    const subs = [
      t('p1', 10, 10, true, new Date('2026-05-12T00:00:00Z')), // 100%
      t('p2', 2, 4, true, new Date('2026-05-12T00:05:00Z')),   // 50%
    ];
    expect(computeCodingScore(subs)).toBe(75);
  });

  it('falls back to 0 when totalCount is 0 (defensive)', () => {
    // Should never happen in practice — every seeded problem has
    // tests. But a misconfigured problem must not cause a divide-by-
    // zero crash; we score it as 0% (the candidate has no signal).
    const subs = [t('p1', 0, 0, true, new Date('2026-05-12T00:00:00Z'))];
    expect(computeCodingScore(subs)).toBe(0);
  });
});
