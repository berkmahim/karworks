import {
  AiUsageScenarioKind,
  InterviewDifficulty,
  type EnglishMcqQuestion,
  type AiUsageScenario,
} from '@prisma/client';

export interface AiUsageTask {
  id: string;
  prompt: string;
}

export interface AiUsageScenarioView {
  id: string;
  title: string;
  brief: string;
  kind: AiUsageScenarioKind;
  difficulty: InterviewDifficulty;
  tasks: AiUsageTask[];
}

export interface EnglishMcqQuestionView {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  skill: string | null;
  difficulty: InterviewDifficulty | null;
}

export const CURATED_AI_USAGE_SCENARIOS: AiUsageScenarioView[] = [
  {
    id: 'curated-ai-usage-mvp-prompt',
    title: 'MVP prompt for a recruiter dashboard',
    brief:
      'You are asked to guide an AI coding assistant to build the first version of a recruiter dashboard that lists candidates, stage scores, and follow-up actions. Write the prompt package you would give the assistant.',
    kind: AiUsageScenarioKind.PROMPT_AUTHORING,
    difficulty: InterviewDifficulty.JUNIOR,
    tasks: [
      {
        id: 'context',
        prompt:
          'Write the initial prompt that gives the assistant enough product context, user goal, constraints, and expected output.',
      },
      {
        id: 'iteration',
        prompt:
          'Write the follow-up prompt you would use after the assistant returns a working but messy implementation.',
      },
    ],
  },
  {
    id: 'curated-ai-usage-bug-guidance',
    title: 'Debug a broken API filter',
    brief:
      'A job-search endpoint returns exact title matches only. Users expect flexible matching across title, company, location, description, skills, and work mode. Explain how you would guide an AI assistant to diagnose and fix this.',
    kind: AiUsageScenarioKind.BUG_GUIDANCE,
    difficulty: InterviewDifficulty.MID,
    tasks: [
      {
        id: 'diagnosis',
        prompt:
          'Write the prompt that asks the assistant to inspect the likely backend and frontend code paths without making unsafe assumptions.',
      },
      {
        id: 'validation',
        prompt:
          'Write the prompt that asks for tests and verification steps proving flexible search works.',
      },
    ],
  },
  {
    id: 'curated-ai-usage-prod-refactor',
    title: 'Refactor a production interview room',
    brief:
      'A live interview room has unstable turn-taking and too many visual distractions. You need an AI assistant to refactor it without breaking existing audio/session logic.',
    kind: AiUsageScenarioKind.PROMPT_AUTHORING,
    difficulty: InterviewDifficulty.SENIOR,
    tasks: [
      {
        id: 'plan',
        prompt:
          'Write a prompt that asks the assistant for a scoped refactor plan grounded in the current codebase.',
      },
      {
        id: 'guardrails',
        prompt:
          'Write the guardrail prompt that prevents regressions in microphone permissions, evaluation callbacks, and mobile behavior.',
      },
      {
        id: 'review',
        prompt:
          'Write the review prompt you would use to make the assistant critique its own changes before shipping.',
      },
    ],
  },
  {
    id: 'curated-ai-usage-staff-architecture',
    title: 'AI-assisted architecture decision',
    brief:
      'You are evaluating whether a typed assessment service should reuse the existing voice-evaluation queue or introduce a separate scoring service. Use an AI assistant to help, but keep ownership of the decision.',
    kind: AiUsageScenarioKind.BUG_GUIDANCE,
    difficulty: InterviewDifficulty.STAFF,
    tasks: [
      {
        id: 'decision-context',
        prompt:
          'Write the prompt that frames the architecture decision, trade-offs, constraints, and unknowns.',
      },
      {
        id: 'risk-review',
        prompt:
          'Write the prompt that asks the assistant to challenge the decision and list production risks.',
      },
    ],
  },
];

export const CURATED_ENGLISH_MCQ_QUESTIONS: EnglishMcqQuestionView[] = [
  {
    id: 'curated-english-a2-present-perfect',
    prompt: 'Choose the most natural sentence.',
    options: [
      'I work here since two years.',
      'I have worked here for two years.',
      'I am work here for two years.',
      'I worked here since two years.',
    ],
    correctIndex: 1,
    skill: 'Grammar',
    difficulty: InterviewDifficulty.JUNIOR,
  },
  {
    id: 'curated-english-b1-clarification',
    prompt:
      'In an interview, the question is unclear. Which response is strongest?',
    options: [
      'I do not know.',
      'Can you repeat?',
      'Could you clarify whether you mean the database layer or the API layer?',
      'This topic is not important.',
    ],
    correctIndex: 2,
    skill: 'Comprehension',
    difficulty: InterviewDifficulty.JUNIOR,
  },
  {
    id: 'curated-english-b1-preposition',
    prompt: 'Complete the sentence: "I am responsible ___ deployment."',
    options: ['for', 'of', 'from', 'at'],
    correctIndex: 0,
    skill: 'Grammar',
    difficulty: InterviewDifficulty.MID,
  },
  {
    id: 'curated-english-b2-ownership',
    prompt: 'Which sentence best communicates ownership?',
    options: [
      'The bug was fixed somehow.',
      'We did things and it became better.',
      'I traced the failing request, found the cache invalidation bug, and shipped a regression test.',
      'It was not my responsibility.',
    ],
    correctIndex: 2,
    skill: 'Fluency',
    difficulty: InterviewDifficulty.MID,
  },
  {
    id: 'curated-english-b2-tradeoff',
    prompt:
      'Choose the clearest way to explain a technical trade-off in English.',
    options: [
      'It depends, and I used the better one.',
      'Caching improves read latency, but we need invalidation rules so users do not see stale data.',
      'Cache is good because fast.',
      'The database should be cached always.',
    ],
    correctIndex: 1,
    skill: 'Technical vocabulary',
    difficulty: InterviewDifficulty.MID,
  },
  {
    id: 'curated-english-c1-concision',
    prompt: 'Which answer is concise and interview-appropriate?',
    options: [
      'Basically, actually, I kind of maybe would possibly try logs.',
      'I would first reproduce the issue, inspect logs around the failing request, and isolate whether the fault is data, network, or application logic.',
      'There are many things and all are important for debugging.',
      'Debugging means finding bugs in the code.',
    ],
    correctIndex: 1,
    skill: 'Spoken clarity',
    difficulty: InterviewDifficulty.SENIOR,
  },
  {
    id: 'curated-english-c1-nuance',
    prompt:
      'Which phrase best softens disagreement in a professional interview?',
    options: [
      'You are wrong.',
      'That makes no sense.',
      'I see the benefit, but I would be concerned about operational complexity.',
      'I disagree because my idea is better.',
    ],
    correctIndex: 2,
    skill: 'Soft-skill communication',
    difficulty: InterviewDifficulty.SENIOR,
  },
  {
    id: 'curated-english-c2-synthesis',
    prompt:
      'Which sentence best synthesizes a complex answer without overexplaining?',
    options: [
      'The main risk is not the queue itself, but observability around retries and dead-letter handling.',
      'Queues are very advanced and used by many systems.',
      'I would use a queue because queues are queue systems.',
      'The retry is good but sometimes not good.',
    ],
    correctIndex: 0,
    skill: 'Synthesis',
    difficulty: InterviewDifficulty.STAFF,
  },
];

const DIFFICULTY_ORDER: InterviewDifficulty[] = [
  InterviewDifficulty.INTERN,
  InterviewDifficulty.JUNIOR,
  InterviewDifficulty.MID,
  InterviewDifficulty.SENIOR,
  InterviewDifficulty.STAFF,
];

function difficultyDistance(
  a: InterviewDifficulty | null | undefined,
  b: InterviewDifficulty,
): number {
  if (!a) return 99;
  return Math.abs(DIFFICULTY_ORDER.indexOf(a) - DIFFICULTY_ORDER.indexOf(b));
}

function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function normalizeTasks(tasks: unknown): AiUsageTask[] {
  if (!Array.isArray(tasks)) return [];
  return tasks
    .map((task, index) => {
      if (!task || typeof task !== 'object') return null;
      const candidate = task as { id?: unknown; prompt?: unknown };
      if (typeof candidate.prompt !== 'string') return null;
      return {
        id: typeof candidate.id === 'string' ? candidate.id : `task-${index}`,
        prompt: candidate.prompt,
      };
    })
    .filter((task): task is AiUsageTask => task !== null);
}

export function aiScenarioRowToView(row: AiUsageScenario): AiUsageScenarioView {
  return {
    id: row.id,
    title: row.title,
    brief: row.brief,
    kind: row.kind,
    difficulty: row.difficulty,
    tasks: normalizeTasks(row.tasks),
  };
}

export function englishQuestionRowToView(
  row: EnglishMcqQuestion,
): EnglishMcqQuestionView {
  return {
    id: row.id,
    prompt: row.prompt,
    options: row.options,
    correctIndex: row.correctIndex,
    skill: row.skill,
    difficulty: row.difficulty,
  };
}

export function pickAiUsageScenario(
  interviewId: string,
  difficulty: InterviewDifficulty | null,
  rows: AiUsageScenarioView[],
): AiUsageScenarioView {
  const targetDifficulty = difficulty ?? InterviewDifficulty.MID;
  const candidates = rows.length > 0 ? rows : CURATED_AI_USAGE_SCENARIOS;
  const sorted = [...candidates].sort((a, b) => {
    const byDistance =
      difficultyDistance(a.difficulty, targetDifficulty) -
      difficultyDistance(b.difficulty, targetDifficulty);
    if (byDistance !== 0) return byDistance;
    return a.id.localeCompare(b.id);
  });
  const nearestDistance = difficultyDistance(
    sorted[0]?.difficulty,
    targetDifficulty,
  );
  const nearest = sorted.filter(
    (item) =>
      difficultyDistance(item.difficulty, targetDifficulty) === nearestDistance,
  );
  return nearest[stableHash(interviewId) % nearest.length];
}

export function pickEnglishQuestions(
  interviewId: string,
  difficulty: InterviewDifficulty | null,
  rows: EnglishMcqQuestionView[],
  count = 8,
): EnglishMcqQuestionView[] {
  const targetDifficulty = difficulty ?? InterviewDifficulty.MID;
  const candidates = rows.length > 0 ? rows : CURATED_ENGLISH_MCQ_QUESTIONS;
  return [...candidates]
    .sort((a, b) => {
      const byDistance =
        difficultyDistance(a.difficulty, targetDifficulty) -
        difficultyDistance(b.difficulty, targetDifficulty);
      if (byDistance !== 0) return byDistance;
      return (
        stableHash(`${interviewId}:${a.id}`) -
        stableHash(`${interviewId}:${b.id}`)
      );
    })
    .slice(0, count);
}
