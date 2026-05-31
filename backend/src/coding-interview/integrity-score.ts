export type CodingIntegrityRiskLevel = 'low' | 'medium' | 'high';

export interface CodingIntegritySignals {
  riskLevel: CodingIntegrityRiskLevel;
  flags: string[];
  pasteCount: number;
  pastedChars: number;
  largestPasteChars: number;
  pastedRatio: number;
  blurCount: number;
  blurMs: number;
  tabSwitches: number;
}

interface IntegrityEvent {
  type?: unknown;
  chars?: unknown;
  durationMs?: unknown;
}

/**
 * Scores coding-room integrity from editor telemetry. This is not an automatic
 * cheating verdict; it produces review signals for recruiters and transparency
 * for candidates.
 */
export function computeIntegritySignals(
  events: unknown[],
  options: { finalCodeLength: number },
): CodingIntegritySignals {
  const normalized = events.filter(isIntegrityEvent);
  const pasteEvents = normalized.filter((event) => event.type === 'paste');
  const blurEvents = normalized.filter((event) => event.type === 'blur');
  const tabSwitches = normalized.filter(
    (event) => event.type === 'tabswitch',
  ).length;

  const pasteSizes = pasteEvents.map((event) => positiveInt(event.chars));
  const pastedChars = pasteSizes.reduce((sum, chars) => sum + chars, 0);
  const largestPasteChars = Math.max(0, ...pasteSizes);
  const finalCodeLength = Math.max(1, Math.round(options.finalCodeLength));
  const pastedRatio = Math.min(1, round2(pastedChars / finalCodeLength));
  const blurDurations = blurEvents.map((event) =>
    positiveInt(event.durationMs),
  );
  const blurMs = blurDurations.reduce((sum, duration) => sum + duration, 0);

  const flags: string[] = [];
  const highRisk = new Set<string>();
  const mediumRisk = new Set<string>();

  if (largestPasteChars >= 800 && largestPasteChars / finalCodeLength >= 0.45) {
    const flag = 'Large single paste relative to the final solution.';
    flags.push(flag);
    highRisk.add(flag);
  } else if (
    largestPasteChars >= 400 &&
    largestPasteChars / finalCodeLength >= 0.3
  ) {
    const flag = 'Meaningful paste event during the coding session.';
    flags.push(flag);
    mediumRisk.add(flag);
  }

  if (pastedRatio >= 0.75) {
    const flag = 'Most of the final code appears to have been pasted.';
    flags.push(flag);
    highRisk.add(flag);
  } else if (pastedRatio >= 0.4) {
    const flag = 'A substantial share of the final code was pasted.';
    flags.push(flag);
    mediumRisk.add(flag);
  }

  if (blurMs >= 300_000) {
    const flag = 'Long time away from the coding window.';
    flags.push(flag);
    highRisk.add(flag);
  } else if (blurMs >= 120_000 || blurEvents.length >= 5) {
    const flag = 'Repeated or extended focus loss during the session.';
    flags.push(flag);
    mediumRisk.add(flag);
  }

  if (tabSwitches >= 8) {
    const flag = 'Frequent tab switches while solving.';
    flags.push(flag);
    highRisk.add(flag);
  } else if (tabSwitches >= 3) {
    const flag = 'Several tab switches while solving.';
    flags.push(flag);
    mediumRisk.add(flag);
  }

  const riskLevel: CodingIntegrityRiskLevel =
    highRisk.size > 0 ? 'high' : mediumRisk.size > 0 ? 'medium' : 'low';

  return {
    riskLevel,
    flags:
      flags.length > 0 ? flags : ['No notable coding-room integrity signals.'],
    pasteCount: pasteEvents.length,
    pastedChars,
    largestPasteChars,
    pastedRatio,
    blurCount: blurEvents.length,
    blurMs,
    tabSwitches,
  };
}

function isIntegrityEvent(value: unknown): value is IntegrityEvent {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function positiveInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : 0;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
