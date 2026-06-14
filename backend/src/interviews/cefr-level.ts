export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

/**
 * Converts the combined English assessment score into a CEFR band.
 *
 * The mapping is intentionally deterministic and conservative: a candidate
 * needs sustained high performance to reach C1/C2 because the platform only
 * has a short spoken sample plus an MCQ check, not a full language exam.
 */
export function cefrLevelFromScore(score: number): CefrLevel {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 90) return 'C2';
  if (clamped >= 78) return 'C1';
  if (clamped >= 64) return 'B2';
  if (clamped >= 48) return 'B1';
  if (clamped >= 32) return 'A2';
  return 'A1';
}
