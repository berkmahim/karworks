import type { ConversationTranscriptMessage } from '../elevenlabs/elevenlabs.service';

/**
 * Delivery metrics computed from the ElevenLabs transcript without any LLM
 * call. The signal is "how the candidate said it" — independent from "what
 * they said" (that's the existing `interviewScore`).
 *
 * We track:
 *  - `wordsPerMinute` — too slow (<90) reads as "halting"; too fast (>200)
 *    reads as "rambling". Real-world public-speaking sweet spot is 140–170.
 *  - `fillerWordsPerMinute` — uses an internationalised list. Above ~6/min
 *    starts being noticeable to a human listener.
 *  - `score` — 0–100 composite that combines the two with humane curves so
 *    a candidate who spoke clearly at 130 wpm with 1 filler/min scores ~95
 *    and one who barely spoke at 60 wpm with no fillers still scores poorly
 *    (you can't have great delivery with nothing to evaluate).
 *  - `notes` — short bullet labels for the UI ("Clear pacing", "Frequent
 *    'um' usage", etc.) so we don't have to make the frontend re-derive
 *    interpretation from raw numbers.
 */
export interface DeliveryMetrics {
  /** 0–100 composite score; higher = better delivery. */
  score: number;
  /** Average candidate words per minute across the whole session. */
  wordsPerMinute: number;
  /** Filler-word density — occurrences per minute of candidate speech. */
  fillerWordsPerMinute: number;
  /** Total filler words detected (raw count, useful for debugging). */
  fillerCount: number;
  /** Total words spoken by the candidate. */
  wordCount: number;
  /** Total seconds the candidate was speaking. */
  candidateSpeakingSecs: number;
  /** Short, human-readable bullets the UI surfaces. */
  notes: string[];
}

/**
 * Multilingual filler-word list. Word boundaries are enforced via regex so
 * "uma" doesn't match "um". The list is intentionally short — overfitting to
 * regional fillers ("eee", "este") creates more false positives than signal.
 *
 * Add to this with care: every entry runs against every transcript turn.
 */
const FILLER_WORDS = [
  // English
  'um',
  'uh',
  'erm',
  'er',
  'like',
  'basically',
  'literally',
  'actually',
  'sort of',
  'kind of',
  'you know',
  'i mean',
  'so yeah',
  // Turkish (project ships Turkish localisation)
  'şey',
  'yani',
  'işte',
  'falan',
  'hani',
];

/**
 * Compile to a single regex with alternation; case-insensitive; word-boundary
 * anchored. Multi-word fillers ("you know", "kind of") are space-tolerant.
 */
const FILLER_REGEX = new RegExp(
  '\\b(?:' +
    FILLER_WORDS.map((w) => w.replace(/\s+/g, '\\s+')).join('|') +
    ')\\b',
  'gi',
);

/**
 * Compute delivery metrics from the ElevenLabs transcript turns. Pure
 * function — no I/O — so it's trivial to unit-test and never blocks the
 * evaluation pipeline if it throws.
 *
 * @param transcript  Ordered turn list from ElevenLabs. Only `role: 'user'`
 *                    turns count as candidate speech.
 */
export function computeDeliveryMetrics(
  transcript: ConversationTranscriptMessage[],
): DeliveryMetrics {
  const candidateTurns = transcript.filter(
    (t) =>
      t.role === 'user' &&
      typeof t.message === 'string' &&
      t.message.trim().length > 0,
  );

  // Combined candidate text — we only count fillers and words inside what
  // the candidate said, never what the agent said.
  const candidateText = candidateTurns
    .map((t) => t.message as string)
    .join(' ')
    .toLowerCase();

  const wordCount = countWords(candidateText);
  const fillerCount = (candidateText.match(FILLER_REGEX) ?? []).length;
  const candidateSpeakingSecs = estimateSpeakingSeconds(candidateTurns);
  const minutes = candidateSpeakingSecs / 60;

  const wordsPerMinute = minutes > 0 ? wordCount / minutes : 0;
  const fillerWordsPerMinute = minutes > 0 ? fillerCount / minutes : 0;

  return {
    score: scoreDelivery({
      wordsPerMinute,
      fillerWordsPerMinute,
      candidateSpeakingSecs,
      wordCount,
    }),
    wordsPerMinute: round1(wordsPerMinute),
    fillerWordsPerMinute: round1(fillerWordsPerMinute),
    fillerCount,
    wordCount,
    candidateSpeakingSecs: Math.round(candidateSpeakingSecs),
    notes: buildNotes({ wordsPerMinute, fillerWordsPerMinute, wordCount }),
  };
}

// ───────────────────────────────────────────────────────────────────────────
// Internals
// ───────────────────────────────────────────────────────────────────────────

function countWords(text: string): number {
  if (!text) return 0;
  // Strip filler markers from the count? No — we count them as words too,
  // they ARE words. The penalty for fillers comes from `fillerCount`.
  const tokens = text.match(/\b[\p{L}\p{N}']+\b/gu) ?? [];
  return tokens.length;
}

/**
 * Estimate total speaking time. Each turn's duration is the gap to the
 * NEXT turn's `time_in_call_secs` (since ElevenLabs only timestamps
 * turn-start, not turn-end). For the final turn, fall back to "words / 2.5"
 * (≈ 150 wpm) as a graceful estimate.
 */
function estimateSpeakingSeconds(
  candidateTurns: ConversationTranscriptMessage[],
): number {
  if (candidateTurns.length === 0) return 0;

  // We need the WHOLE transcript order, not just user turns, to compute
  // gaps — but the caller only passes us user turns. Approximate by using
  // the gap between consecutive user turns. This systematically over-counts
  // (it includes the agent turn between two user turns), so we apply a 0.5
  // factor as a reasonable average — half the gap is the user's, half the
  // agent's.
  let total = 0;
  for (let i = 0; i < candidateTurns.length; i++) {
    const turn = candidateTurns[i];
    const next = candidateTurns[i + 1];
    const t0 = turn.time_in_call_secs ?? 0;
    if (next && typeof next.time_in_call_secs === 'number') {
      const gap = Math.max(0, next.time_in_call_secs - t0);
      total += gap * 0.5;
    } else {
      // Final turn — estimate from word count at ≈150 wpm.
      const words = countWords((turn.message ?? '').toLowerCase());
      total += words / 2.5;
    }
  }

  // Floor to avoid divide-by-zero in the caller and to handle empty/missing
  // timestamps gracefully (returns 0 for an empty transcript).
  return total > 0 ? total : 0;
}

interface ScoreInput {
  wordsPerMinute: number;
  fillerWordsPerMinute: number;
  candidateSpeakingSecs: number;
  wordCount: number;
}

function scoreDelivery({
  wordsPerMinute,
  fillerWordsPerMinute,
  candidateSpeakingSecs,
  wordCount,
}: ScoreInput): number {
  // Almost-no-speech case: there's nothing to evaluate. Cap the score at 30
  // so a candidate who says nothing doesn't get rewarded for "no fillers".
  if (wordCount < 30 || candidateSpeakingSecs < 20) return 30;

  // Pacing curve: bell around 140–170 wpm; tails decay linearly to 50% at
  // 80 wpm and at 220 wpm.
  const pacing = (() => {
    if (wordsPerMinute >= 140 && wordsPerMinute <= 170) return 1;
    if (wordsPerMinute < 140) {
      const drop = (140 - wordsPerMinute) / 60; // 0 at 140, 1 at 80
      return Math.max(0.4, 1 - drop * 0.5);
    }
    const drop = (wordsPerMinute - 170) / 50; // 0 at 170, 1 at 220
    return Math.max(0.4, 1 - drop * 0.5);
  })();

  // Filler curve: 0/min = 1.0, 6/min = 0.7, 12/min = 0.4, 20+/min = 0.1.
  const fillerPenalty = Math.max(
    0.1,
    1 - Math.min(fillerWordsPerMinute, 20) * 0.045,
  );

  // 60% pacing, 40% filler — both matter, but content delivery rate
  // dominates because a slow but clean speaker is harder to listen to than
  // a brisk speaker with the occasional "um".
  const composite = pacing * 0.6 + fillerPenalty * 0.4;
  return Math.round(composite * 100);
}

function buildNotes({
  wordsPerMinute,
  fillerWordsPerMinute,
  wordCount,
}: Omit<ScoreInput, 'candidateSpeakingSecs'>): string[] {
  const notes: string[] = [];

  if (wordCount < 30) {
    notes.push('Very limited candidate speech captured');
    return notes; // Other notes are misleading on a tiny sample.
  }

  if (wordsPerMinute < 100) {
    notes.push('Speaking pace was slow — answers may have felt halting');
  } else if (wordsPerMinute > 200) {
    notes.push('Speaking pace was very fast — risk of seeming rushed');
  } else if (wordsPerMinute >= 140 && wordsPerMinute <= 170) {
    notes.push('Clear, conversational pace');
  }

  if (fillerWordsPerMinute < 2) {
    notes.push('Filler words were rare — polished delivery');
  } else if (fillerWordsPerMinute >= 6 && fillerWordsPerMinute < 12) {
    notes.push("Frequent filler usage ('um', 'like', 'you know')");
  } else if (fillerWordsPerMinute >= 12) {
    notes.push('Filler words were dominant — distracted from content');
  }

  return notes;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
