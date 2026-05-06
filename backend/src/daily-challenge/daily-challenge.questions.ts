import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  Specialization,
} from '@prisma/client';

/**
 * Curated pool for the Daily Challenge feature.
 *
 * Why a hand-curated array instead of an LLM-generated rotation?
 *  - Determinism. The same calendar day MUST surface the same question to
 *    every user worldwide so the leaderboard / "shared challenge" feel
 *    works. LLMs are non-deterministic.
 *  - Quality. Every question here was written to be answerable in 3-5
 *    minutes and to discriminate between strong and weak senior candidates.
 *  - Cost. Daily LLM generation × every login would burn budget for no
 *    benefit; the question text changes once per day.
 *
 * Selection: `hash(date) % questions.length` — so adding a question shifts
 * the rotation but doesn't reroll past days. Past leaderboards stay valid.
 *
 * Adding new questions: push to the END of the array. Never reorder
 * existing entries — the rotation index would shift for past days.
 */
export interface DailyChallengeQuestion {
  /** Question text — surfaced to the agent as `practice_question`. */
  question: string;
  /** Topic context shown on the dashboard widget ("Backend systems design"). */
  topic: string;
  category: InterviewCategory;
  discipline: Discipline | null;
  specialization: Specialization | null;
  difficulty: InterviewDifficulty;
}

export const DAILY_CHALLENGE_QUESTIONS: DailyChallengeQuestion[] = [
  {
    question:
      'Walk me through how you would design the data model for a system that powers personalized "for you" feeds for 100M users. Where do reads happen, and what do you cache?',
    topic: 'Backend systems design',
    category: InterviewCategory.TECHNICAL,
    discipline: Discipline.BACKEND,
    specialization: Specialization.GENERAL_BACKEND,
    difficulty: InterviewDifficulty.ADVANCED,
  },
  {
    question:
      'Explain what "rendering boundaries" means in modern Next.js. When should something be a server component vs a client component, and what breaks if you get it wrong?',
    topic: 'Frontend architecture',
    category: InterviewCategory.TECHNICAL,
    discipline: Discipline.FRONTEND,
    specialization: Specialization.REACT,
    difficulty: InterviewDifficulty.INTERMEDIATE,
  },
  {
    question:
      "Tell me about a time you disagreed with a senior engineer about a technical decision. How did you resolve it, and what did you take from the experience?",
    topic: 'Behavioural — collaboration',
    category: InterviewCategory.HR,
    discipline: null,
    specialization: null,
    difficulty: InterviewDifficulty.INTERMEDIATE,
  },
  {
    question:
      'How does Redis decide which keys to evict when memory is full? Name the policies and describe a scenario where the default choice would silently corrupt your application.',
    topic: 'Databases & caching',
    category: InterviewCategory.TECHNICAL,
    discipline: Discipline.BACKEND,
    specialization: Specialization.GENERAL_BACKEND,
    difficulty: InterviewDifficulty.ADVANCED,
  },
  {
    question:
      'Describe TLS handshake at a high level: what does the server prove, what does the client prove (if anything), and what does the user actually see in the browser when something is wrong?',
    topic: 'Network fundamentals',
    category: InterviewCategory.TECHNICAL,
    discipline: Discipline.BACKEND,
    specialization: Specialization.GENERAL_BACKEND,
    difficulty: InterviewDifficulty.INTERMEDIATE,
  },
  {
    question:
      'You inherited a React app where every navigation triggers a full page re-render. The previous engineer used Redux for everything, including form input state. Where do you start, and what do you measure?',
    topic: 'Frontend performance',
    category: InterviewCategory.TECHNICAL,
    discipline: Discipline.FRONTEND,
    specialization: Specialization.REACT,
    difficulty: InterviewDifficulty.ADVANCED,
  },
  {
    question:
      "What's your process for debugging an intermittent production bug that you cannot reproduce locally? Walk me through a real example, not a textbook one.",
    topic: 'Debugging — real-world',
    category: InterviewCategory.HR,
    discipline: null,
    specialization: null,
    difficulty: InterviewDifficulty.INTERMEDIATE,
  },
];

/**
 * Return a stable index into `DAILY_CHALLENGE_QUESTIONS` for the given
 * calendar date in UTC. Same date in → same index out, regardless of
 * server timezone. We use a simple FNV-1a-style mix to spread consecutive
 * days across the pool (a naive `dayOfYear % length` would clump weeks
 * onto the same question if the pool size shared a small factor with 7).
 */
export function pickIndexForDate(date: Date, poolSize: number): number {
  // Anchor to UTC midnight so the same day always hashes the same.
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate();
  const key = `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;

  let hash = 0x811c9dc5;
  for (const ch of key) {
    hash ^= ch.charCodeAt(0);
    // Multiply by FNV prime, keep in 32-bit unsigned range.
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % poolSize;
}

/**
 * Convenience wrapper: returns the question for the given date.
 */
export function getQuestionForDate(date: Date): DailyChallengeQuestion {
  const idx = pickIndexForDate(date, DAILY_CHALLENGE_QUESTIONS.length);
  return DAILY_CHALLENGE_QUESTIONS[idx];
}

/**
 * Returns midnight-UTC for the given date as a plain `Date` (with time
 * component zeroed). Used as the canonical bucket for "have they taken
 * today's challenge yet?" queries.
 */
export function todayUtcMidnight(now: Date = new Date()): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}
