/**
 * Seed script for the curated coding-problem bank.
 *
 * Phase A: just Two Sum. Phase B will replace this with a 30-problem
 * payload. Idempotent — slug-based upserts so re-running doesn't dupe.
 *
 * Run with:  cd backend && npx ts-node prisma/seed-coding-problems.ts
 */

import { PrismaClient, InterviewDifficulty } from '@prisma/client';

interface SeedTestCase {
  /** Args passed to the candidate's `solution` function. */
  input: unknown[];
  /** Expected return value. */
  expected: unknown;
  /** Visible (shown in problem statement) vs hidden (only pass/fail surfaced). */
  isHidden: boolean;
  /** 1-indexed display ordinal. Examples first, then hidden. */
  ordinal: number;
}

interface SeedProblem {
  slug: string;
  title: string;
  difficulty: InterviewDifficulty;
  topics: string[];
  description: string;
  examples: Array<{ input: string; output: string; explanation?: string }>;
  constraints: string[];
  starterCode: Record<string, string>;
  referenceSolution?: Record<string, string>;
  testCases: SeedTestCase[];
}

const TWO_SUM: SeedProblem = {
  slug: 'two-sum',
  title: 'Two Sum',
  difficulty: InterviewDifficulty.JUNIOR,
  topics: ['array', 'hashmap'],
  description: `Given an array of integers \`nums\` and an integer \`target\`, return the **indices of the two numbers** such that they add up to \`target\`.

You may assume that each input has **exactly one solution**, and you may not use the same element twice. You can return the answer in any order, but the test cases expect them in ascending order of index.

Implement a function called \`solution\` that takes the array and the target.`,
  examples: [
    {
      input: 'nums = [2, 7, 11, 15], target = 9',
      output: '[0, 1]',
      explanation: 'nums[0] + nums[1] = 2 + 7 = 9, so we return [0, 1].',
    },
    {
      input: 'nums = [3, 2, 4], target = 6',
      output: '[1, 2]',
    },
    {
      input: 'nums = [3, 3], target = 6',
      output: '[0, 1]',
    },
  ],
  constraints: [
    '2 ≤ nums.length ≤ 10⁴',
    '-10⁹ ≤ nums[i] ≤ 10⁹',
    '-10⁹ ≤ target ≤ 10⁹',
    'Exactly one valid answer exists.',
  ],
  starterCode: {
    // The harness invokes a function named `solution`. We expose it as a
    // friendly alias `twoSum` inside the candidate's code so the
    // signature reads naturally — they implement `twoSum`, the bottom
    // line wires it to `solution`.
    javascript: `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number[]}
 */
function solution(nums, target) {
  // Your code here
}
`,
  },
  referenceSolution: {
    javascript: `function solution(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}`,
  },
  testCases: [
    // Visible cases (shown in problem statement examples)
    { input: [[2, 7, 11, 15], 9], expected: [0, 1], isHidden: false, ordinal: 1 },
    { input: [[3, 2, 4], 6], expected: [1, 2], isHidden: false, ordinal: 2 },
    { input: [[3, 3], 6], expected: [0, 1], isHidden: false, ordinal: 3 },
    // Hidden cases (graded but never shown)
    { input: [[1, 5, 8, 11, 14], 19], expected: [2, 3], isHidden: true, ordinal: 4 },
    {
      input: [[-3, 4, 3, 90], 0],
      expected: [0, 2],
      isHidden: true,
      ordinal: 5,
    },
    {
      // Two equal small numbers
      input: [[0, 4, 3, 0], 0],
      expected: [0, 3],
      isHidden: true,
      ordinal: 6,
    },
    {
      // Negative target
      input: [[-1, -2, -3, -4, -5], -8],
      expected: [2, 4],
      isHidden: true,
      ordinal: 7,
    },
    {
      // Larger array — checks O(n) vs O(n²)
      input: [
        Array.from({ length: 1000 }, (_, i) => i + 1),
        1999,
      ],
      expected: [998, 999],
      isHidden: true,
      ordinal: 8,
    },
    {
      // Boundary: minimum length
      input: [[5, 5], 10],
      expected: [0, 1],
      isHidden: true,
      ordinal: 9,
    },
    {
      // Order matters: pair must be the FIRST valid pair
      input: [[1, 2, 3, 4, 5, 6], 7],
      expected: [0, 5],
      isHidden: true,
      ordinal: 10,
    },
  ],
};

const PROBLEMS_TO_SEED: SeedProblem[] = [TWO_SUM];

async function main() {
  const prisma = new PrismaClient();
  try {
    for (const p of PROBLEMS_TO_SEED) {
      // Upsert: keyed by slug (immutable handle), so re-running this
      // script updates rather than duplicates.
      const existing = await prisma.codingProblem.findUnique({
        where: { slug: p.slug },
      });
      if (existing) {
        // Replace the row — we trust the seed file as the source of
        // truth for curated problems. Wipe the test cases first because
        // ordinals/expected may have shifted.
        await prisma.codingProblemTestCase.deleteMany({
          where: { problemId: existing.id },
        });
        await prisma.codingProblem.update({
          where: { id: existing.id },
          data: {
            title: p.title,
            difficulty: p.difficulty,
            topics: p.topics,
            description: p.description,
            examples: p.examples,
            constraints: p.constraints,
            starterCode: p.starterCode,
            // Prisma's JsonNull vs DbNull: pass undefined to skip the
            // column entirely when no reference solution is provided.
            ...(p.referenceSolution
              ? { referenceSolution: p.referenceSolution }
              : {}),
            testCases: {
              create: p.testCases.map((t) => ({
                input: t.input as never,
                expected: t.expected as never,
                isHidden: t.isHidden,
                ordinal: t.ordinal,
              })),
            },
          },
        });
        console.log(`✓ Updated problem "${p.slug}"`);
      } else {
        await prisma.codingProblem.create({
          data: {
            slug: p.slug,
            title: p.title,
            difficulty: p.difficulty,
            topics: p.topics,
            description: p.description,
            examples: p.examples,
            constraints: p.constraints,
            starterCode: p.starterCode,
            // Prisma's JsonNull vs DbNull: pass undefined to skip the
            // column entirely when no reference solution is provided.
            ...(p.referenceSolution
              ? { referenceSolution: p.referenceSolution }
              : {}),
            testCases: {
              create: p.testCases.map((t) => ({
                input: t.input as never,
                expected: t.expected as never,
                isHidden: t.isHidden,
                ordinal: t.ordinal,
              })),
            },
          },
        });
        console.log(`✓ Created problem "${p.slug}"`);
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
