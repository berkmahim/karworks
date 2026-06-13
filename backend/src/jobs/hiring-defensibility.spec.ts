import { CandidatePipelineStatus } from '@prisma/client';
import {
  computeDefensibility,
  decisionGroupFor,
  median,
  scoreStats,
  type DecisionRow,
} from './hiring-defensibility';

const row = (
  id: string,
  overallScore: number | null,
  pipelineStatus: CandidatePipelineStatus,
): DecisionRow => ({ id, overallScore, pipelineStatus });

describe('hiring-defensibility', () => {
  describe('decisionGroupFor', () => {
    it('maps ADVANCED/HIRED → advanced, REJECTED → rejected, NEW/SHORTLISTED → pending', () => {
      expect(decisionGroupFor(CandidatePipelineStatus.ADVANCED)).toBe(
        'advanced',
      );
      expect(decisionGroupFor(CandidatePipelineStatus.HIRED)).toBe('advanced');
      expect(decisionGroupFor(CandidatePipelineStatus.REJECTED)).toBe(
        'rejected',
      );
      expect(decisionGroupFor(CandidatePipelineStatus.NEW)).toBe('pending');
      expect(decisionGroupFor(CandidatePipelineStatus.SHORTLISTED)).toBe(
        'pending',
      );
    });
  });

  describe('median', () => {
    it('handles odd, even, and empty inputs without mutating', () => {
      const input = [30, 10, 20];
      expect(median(input)).toBe(20);
      expect(input).toEqual([30, 10, 20]);
      expect(median([10, 20, 30, 40])).toBe(25);
      expect(median([])).toBeNull();
    });
  });

  describe('scoreStats', () => {
    it('returns null fields for an unscored group but keeps the count', () => {
      expect(scoreStats(3, [])).toEqual({
        count: 3,
        scoredCount: 0,
        mean: null,
        median: null,
        min: null,
        max: null,
      });
    });
  });

  describe('computeDefensibility', () => {
    it('reports strong separation when advanced clearly outscore rejected', () => {
      const rows = [
        row('a1', 90, CandidatePipelineStatus.ADVANCED),
        row('a2', 85, CandidatePipelineStatus.HIRED),
        row('r1', 50, CandidatePipelineStatus.REJECTED),
        row('r2', 45, CandidatePipelineStatus.REJECTED),
        row('p1', 70, CandidatePipelineStatus.SHORTLISTED),
      ];

      const result = computeDefensibility(rows);

      expect(result.groups.advanced.median).toBe(88);
      expect(result.groups.rejected.median).toBe(48);
      expect(result.separation.value).toBe(40);
      expect(result.separation.label).toBe('strong');
      expect(result.inversions).toEqual([]);
      expect(result.coverage).toEqual({
        decided: 4,
        decidedWithScore: 4,
        rate: 100,
      });
    });

    it('flags an inverted decision when a rejected candidate outscores the advanced median', () => {
      const rows = [
        row('a1', 60, CandidatePipelineStatus.ADVANCED),
        row('a2', 55, CandidatePipelineStatus.ADVANCED),
        row('r1', 80, CandidatePipelineStatus.REJECTED), // scored above advanced median
        row('r2', 40, CandidatePipelineStatus.REJECTED),
      ];

      const result = computeDefensibility(rows);

      expect(result.separation.label).toBe('inverted'); // median rejected (60) ≥ advanced (57→58)
      const rejectedHigh = result.inversions.find((i) => i.id === 'r1');
      expect(rejectedHigh).toMatchObject({
        decision: 'rejected',
        kind: 'rejected-high',
        score: 80,
      });
    });

    it('marks separation insufficient when a side has fewer than two scored', () => {
      const rows = [
        row('a1', 90, CandidatePipelineStatus.ADVANCED),
        row('r1', 50, CandidatePipelineStatus.REJECTED),
      ];

      const result = computeDefensibility(rows);

      expect(result.separation.value).toBeNull();
      expect(result.separation.label).toBe('insufficient');
    });

    it('surfaces an evidence-coverage gap when decisions lack scores', () => {
      const rows = [
        row('a1', 80, CandidatePipelineStatus.ADVANCED),
        row('a2', null, CandidatePipelineStatus.ADVANCED), // decided, no score
        row('r1', 40, CandidatePipelineStatus.REJECTED),
        row('r2', null, CandidatePipelineStatus.REJECTED), // decided, no score
      ];

      const result = computeDefensibility(rows);

      expect(result.coverage.decided).toBe(4);
      expect(result.coverage.decidedWithScore).toBe(2);
      expect(result.coverage.rate).toBe(50);
    });
  });
});
