/**
 * Seed script for the curated coding-problem bank.
 *
 * Phase B: 10 hand-validated problems spread across the seniority ladder
 * (INTERN→SENIOR) and topic clusters (array, hashmap, string,
 * two-pointer, dp, sliding-window). Each problem has:
 *   - Visible examples (3 cases shown in the problem statement)
 *   - Hidden cases (5-7 graded but never shown)
 *   - Starter code in JavaScript, TypeScript, and Python
 *   - A hand-validated reference solution in JS
 *
 * Java/Go/C# starters arrive in Phase C with the per-problem typed
 * signature schema (typed languages can't reflect on a JSON `args`
 * array the way dynamic ones can).
 *
 * Idempotent — slug-based upserts so re-running doesn't dupe. Run with:
 *   cd backend && npx ts-node prisma/seed-coding-problems.ts
 */

import { PrismaClient, InterviewDifficulty } from '@prisma/client';

interface SeedTestCase {
  /** Args passed to the candidate's `solution` function. */
  input: unknown[];
  /** Expected return value. JSON-stringified equality on the backend. */
  expected: unknown;
  /** Visible (shown in problem statement) vs hidden (only pass/fail). */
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
  typeSignatures?: Record<string, { params: string[]; returns: string }>;
  referenceSolution?: Record<string, string>;
  testCases: SeedTestCase[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Starter-code helpers
// ─────────────────────────────────────────────────────────────────────────────
//
// Every problem reuses the same per-language scaffolding pattern (JSDoc
// header on JS, typed signature on TS, type hints on Python). Centralising
// the format here keeps problems concise and consistent — the body is
// always two lines: "// Your code here" + a placeholder return.

function jsStarter(signature: string, paramDocs: string, returnDoc: string, returnPlaceholder: string): string {
  return `/**
${paramDocs}
 * ${returnDoc}
 */
function solution(${signature}) {
  // Your code here
  return ${returnPlaceholder};
}
`;
}

function tsStarter(signature: string, returnType: string, returnPlaceholder: string): string {
  return `function solution(${signature}): ${returnType} {
  // Your code here
  return ${returnPlaceholder};
}
`;
}

function pythonStarter(signature: string, returnAnnotation: string, returnPlaceholder: string): string {
  return `def solution(${signature}) -> ${returnAnnotation}:
    # Your code here
    return ${returnPlaceholder}
`;
}

const SIGNATURES: Record<string, { params: string[]; returns: string }> = {
  'reverse-string': { params: ['string'], returns: 'string' },
  'two-sum': { params: ['int[]', 'int'], returns: 'int[]' },
  'valid-palindrome': { params: ['string'], returns: 'boolean' },
  'contains-duplicate': { params: ['int[]'], returns: 'boolean' },
  'best-time-to-buy-sell-stock': { params: ['int[]'], returns: 'int' },
  'valid-anagram': { params: ['string', 'string'], returns: 'boolean' },
  'container-with-most-water': { params: ['int[]'], returns: 'int' },
  'longest-substring-without-repeating': { params: ['string'], returns: 'int' },
  'product-of-array-except-self': { params: ['int[]'], returns: 'int[]' },
  'longest-consecutive-sequence': { params: ['int[]'], returns: 'int' },
};

function typedStarters(slug: string) {
  const sig = SIGNATURES[slug];
  const args = sig.params.map((type, i) => `arg${i + 1}`);
  return {
    typeSignatures: {
      java: sig,
      go: sig,
      csharp: sig,
      cpp: sig,
    },
    starterCode: {
      java: `class Solution {
  public static ${javaType(sig.returns)} solution(${sig.params.map((type, i) => `${javaType(type)} ${args[i]}`).join(', ')}) {
    // Your code here
    return ${javaPlaceholder(sig.returns)};
  }
}
`,
      go: `func solution(${sig.params.map((type, i) => `${args[i]} ${goType(type)}`).join(', ')}) ${goType(sig.returns)} {
  // Your code here
  return ${goPlaceholder(sig.returns)}
}
`,
      csharp: `public class Solution {
  public static ${csharpType(sig.returns)} Solution(${sig.params.map((type, i) => `${csharpType(type)} ${args[i]}`).join(', ')}) {
    // Your code here
    return ${csharpPlaceholder(sig.returns)};
  }
}
`,
      cpp: `${cppType(sig.returns)} solution(${sig.params.map((type, i) => `${cppType(type)} ${args[i]}`).join(', ')}) {
  // Your code here
  return ${cppPlaceholder(sig.returns)};
}
`,
    },
  };
}

function javaType(type: string) {
  return {
    int: 'int', long: 'long', double: 'double', boolean: 'boolean', string: 'String',
    'int[]': 'int[]', 'string[]': 'String[]', 'double[]': 'double[]', 'boolean[]': 'boolean[]',
    'int[][]': 'int[][]', 'string[][]': 'String[][]',
  }[type] ?? 'Object';
}
function goType(type: string) {
  return {
    int: 'int', long: 'int64', double: 'float64', boolean: 'bool', string: 'string',
    'int[]': '[]int', 'string[]': '[]string', 'double[]': '[]float64', 'boolean[]': '[]bool',
    'int[][]': '[][]int', 'string[][]': '[][]string',
  }[type] ?? 'any';
}
function csharpType(type: string) {
  return {
    int: 'int', long: 'long', double: 'double', boolean: 'bool', string: 'string',
    'int[]': 'int[]', 'string[]': 'string[]', 'double[]': 'double[]', 'boolean[]': 'bool[]',
    'int[][]': 'int[][]', 'string[][]': 'string[][]',
  }[type] ?? 'object';
}
function cppType(type: string) {
  return {
    int: 'int', long: 'long long', double: 'double', boolean: 'bool', string: 'string',
    'int[]': 'vector<int>', 'string[]': 'vector<string>', 'double[]': 'vector<double>', 'boolean[]': 'vector<bool>',
    'int[][]': 'vector<vector<int>>', 'string[][]': 'vector<vector<string>>',
  }[type] ?? 'auto';
}
function javaPlaceholder(type: string) {
  if (type.endsWith('[]')) return type.endsWith('[][]') ? 'new int[0][0]' : 'new int[0]';
  return type === 'boolean' ? 'false' : type === 'string' ? '""' : '0';
}
function goPlaceholder(type: string) {
  if (type.endsWith('[]')) return `${goType(type)}{}`;
  return type === 'boolean' ? 'false' : type === 'string' ? '""' : '0';
}
function csharpPlaceholder(type: string) {
  if (type.endsWith('[]')) return `System.Array.Empty<${csharpType(type.replace('[]', ''))}>()`;
  return type === 'boolean' ? 'false' : type === 'string' ? '""' : '0';
}
function cppPlaceholder(type: string) {
  if (type.endsWith('[]')) return '{}';
  return type === 'boolean' ? 'false' : type === 'string' ? '""' : '0';
}

// ─────────────────────────────────────────────────────────────────────────────
// Problem 1 — Two Sum (Junior · array, hashmap)
// ─────────────────────────────────────────────────────────────────────────────

const TWO_SUM: SeedProblem = {
  slug: 'two-sum',
  title: 'Two Sum',
  difficulty: InterviewDifficulty.JUNIOR,
  topics: ['array', 'hashmap'],
  description: `Given an array of integers \`nums\` and an integer \`target\`, return the **indices of the two numbers** such that they add up to \`target\`.

You may assume that each input has **exactly one solution**, and you may not use the same element twice. The test cases expect the indices in ascending order.

Implement a function called \`solution\` that takes the array and the target.`,
  examples: [
    { input: 'nums = [2, 7, 11, 15], target = 9', output: '[0, 1]', explanation: 'nums[0] + nums[1] = 2 + 7 = 9.' },
    { input: 'nums = [3, 2, 4], target = 6', output: '[1, 2]' },
    { input: 'nums = [3, 3], target = 6', output: '[0, 1]' },
  ],
  constraints: [
    '2 ≤ nums.length ≤ 10⁴',
    '-10⁹ ≤ nums[i] ≤ 10⁹',
    '-10⁹ ≤ target ≤ 10⁹',
    'Exactly one valid answer exists.',
  ],
  starterCode: {
    javascript: jsStarter(
      'nums, target',
      ' * @param {number[]} nums\n * @param {number} target',
      '@return {number[]}',
      '[]',
    ),
    typescript: tsStarter('nums: number[], target: number', 'number[]', '[]'),
    python: pythonStarter('nums: list[int], target: int', 'list[int]', '[]'),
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
    { input: [[2, 7, 11, 15], 9], expected: [0, 1], isHidden: false, ordinal: 1 },
    { input: [[3, 2, 4], 6], expected: [1, 2], isHidden: false, ordinal: 2 },
    { input: [[3, 3], 6], expected: [0, 1], isHidden: false, ordinal: 3 },
    { input: [[1, 5, 8, 11, 14], 19], expected: [2, 3], isHidden: true, ordinal: 4 },
    { input: [[-3, 4, 3, 90], 0], expected: [0, 2], isHidden: true, ordinal: 5 },
    { input: [[0, 4, 3, 0], 0], expected: [0, 3], isHidden: true, ordinal: 6 },
    { input: [[-1, -2, -3, -4, -5], -8], expected: [2, 4], isHidden: true, ordinal: 7 },
    {
      input: [Array.from({ length: 1000 }, (_, i) => i + 1), 1999],
      expected: [998, 999],
      isHidden: true,
      ordinal: 8,
    },
    { input: [[5, 5], 10], expected: [0, 1], isHidden: true, ordinal: 9 },
    { input: [[1, 2, 3, 4, 5, 6], 7], expected: [0, 5], isHidden: true, ordinal: 10 },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Problem 2 — Reverse String (Intern · string)
// ─────────────────────────────────────────────────────────────────────────────

const REVERSE_STRING: SeedProblem = {
  slug: 'reverse-string',
  title: 'Reverse String',
  difficulty: InterviewDifficulty.INTERN,
  topics: ['string'],
  description: `Given a string \`s\`, return a new string with the characters in reverse order.

Implement a function called \`solution\` that takes one argument and returns the reversed string. Don't worry about Unicode normalisation — the test cases use plain ASCII.`,
  examples: [
    { input: 's = "hello"', output: '"olleh"' },
    { input: 's = "Python"', output: '"nohtyP"' },
    { input: 's = ""', output: '""', explanation: 'The empty string reverses to itself.' },
  ],
  constraints: ['0 ≤ s.length ≤ 10⁵', 's is plain ASCII.'],
  starterCode: {
    javascript: jsStarter('s', ' * @param {string} s', '@return {string}', '""'),
    typescript: tsStarter('s: string', 'string', '""'),
    python: pythonStarter('s: str', 'str', '""'),
  },
  referenceSolution: {
    javascript: `function solution(s) {
  return s.split("").reverse().join("");
}`,
  },
  testCases: [
    { input: ['hello'], expected: 'olleh', isHidden: false, ordinal: 1 },
    { input: ['Python'], expected: 'nohtyP', isHidden: false, ordinal: 2 },
    { input: [''], expected: '', isHidden: false, ordinal: 3 },
    { input: [' '], expected: ' ', isHidden: true, ordinal: 4 },
    { input: ['a'], expected: 'a', isHidden: true, ordinal: 5 },
    { input: ['racecar'], expected: 'racecar', isHidden: true, ordinal: 6 },
    { input: ['12345'], expected: '54321', isHidden: true, ordinal: 7 },
    { input: ['Hello, World!'], expected: '!dlroW ,olleH', isHidden: true, ordinal: 8 },
    { input: ['ab cd'], expected: 'dc ba', isHidden: true, ordinal: 9 },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Problem 3 — Valid Palindrome (Junior · string, two-pointer)
// ─────────────────────────────────────────────────────────────────────────────

const VALID_PALINDROME: SeedProblem = {
  slug: 'valid-palindrome',
  title: 'Valid Palindrome',
  difficulty: InterviewDifficulty.JUNIOR,
  topics: ['string', 'two-pointer'],
  description: `A phrase is a **palindrome** if, after converting all uppercase letters to lowercase and removing all non-alphanumeric characters, it reads the same forwards and backwards.

Given a string \`s\`, return \`true\` if it is a palindrome, otherwise \`false\`.`,
  examples: [
    {
      input: 's = "A man, a plan, a canal: Panama"',
      output: 'true',
      explanation: 'After processing: "amanaplanacanalpanama".',
    },
    { input: 's = "race a car"', output: 'false', explanation: 'After processing: "raceacar" — not a palindrome.' },
    {
      input: 's = " "',
      output: 'true',
      explanation: 'After removing non-alphanumeric characters the string is empty, which is a palindrome.',
    },
  ],
  constraints: [
    '1 ≤ s.length ≤ 2 · 10⁵',
    's is composed of printable ASCII characters.',
  ],
  starterCode: {
    javascript: jsStarter('s', ' * @param {string} s', '@return {boolean}', 'false'),
    typescript: tsStarter('s: string', 'boolean', 'false'),
    python: pythonStarter('s: str', 'bool', 'False'),
  },
  referenceSolution: {
    javascript: `function solution(s) {
  const cleaned = s.toLowerCase().replace(/[^a-z0-9]/g, "");
  let l = 0, r = cleaned.length - 1;
  while (l < r) {
    if (cleaned[l] !== cleaned[r]) return false;
    l++; r--;
  }
  return true;
}`,
  },
  testCases: [
    { input: ['A man, a plan, a canal: Panama'], expected: true, isHidden: false, ordinal: 1 },
    { input: ['race a car'], expected: false, isHidden: false, ordinal: 2 },
    { input: [' '], expected: true, isHidden: false, ordinal: 3 },
    { input: ['0P'], expected: false, isHidden: true, ordinal: 4 },
    { input: ['Was it a car or a cat I saw?'], expected: true, isHidden: true, ordinal: 5 },
    { input: ['Madam'], expected: true, isHidden: true, ordinal: 6 },
    { input: ['12321'], expected: true, isHidden: true, ordinal: 7 },
    { input: ['12345'], expected: false, isHidden: true, ordinal: 8 },
    { input: ['a.'], expected: true, isHidden: true, ordinal: 9 },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Problem 4 — Contains Duplicate (Junior · array, hashmap)
// ─────────────────────────────────────────────────────────────────────────────

const CONTAINS_DUPLICATE: SeedProblem = {
  slug: 'contains-duplicate',
  title: 'Contains Duplicate',
  difficulty: InterviewDifficulty.JUNIOR,
  topics: ['array', 'hashmap'],
  description: `Given an integer array \`nums\`, return \`true\` if any value appears at least twice in the array, and \`false\` if every element is distinct.`,
  examples: [
    { input: 'nums = [1, 2, 3, 1]', output: 'true' },
    { input: 'nums = [1, 2, 3, 4]', output: 'false' },
    { input: 'nums = [1, 1, 1, 3, 3, 4, 3, 2, 4, 2]', output: 'true' },
  ],
  constraints: ['1 ≤ nums.length ≤ 10⁵', '-10⁹ ≤ nums[i] ≤ 10⁹'],
  starterCode: {
    javascript: jsStarter('nums', ' * @param {number[]} nums', '@return {boolean}', 'false'),
    typescript: tsStarter('nums: number[]', 'boolean', 'false'),
    python: pythonStarter('nums: list[int]', 'bool', 'False'),
  },
  referenceSolution: {
    javascript: `function solution(nums) {
  return new Set(nums).size !== nums.length;
}`,
  },
  testCases: [
    { input: [[1, 2, 3, 1]], expected: true, isHidden: false, ordinal: 1 },
    { input: [[1, 2, 3, 4]], expected: false, isHidden: false, ordinal: 2 },
    { input: [[1, 1, 1, 3, 3, 4, 3, 2, 4, 2]], expected: true, isHidden: false, ordinal: 3 },
    { input: [[5]], expected: false, isHidden: true, ordinal: 4 },
    { input: [[5, 5]], expected: true, isHidden: true, ordinal: 5 },
    { input: [[-1, -1, 2]], expected: true, isHidden: true, ordinal: 6 },
    { input: [[1, -1]], expected: false, isHidden: true, ordinal: 7 },
    {
      // Large no-duplicates input — checks set-based O(n) over loop-comparison O(n²).
      input: [Array.from({ length: 1000 }, (_, i) => i)],
      expected: false,
      isHidden: true,
      ordinal: 8,
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Problem 5 — Best Time to Buy and Sell Stock (Mid · array, dp)
// ─────────────────────────────────────────────────────────────────────────────

const BEST_TIME_TO_BUY_SELL_STOCK: SeedProblem = {
  slug: 'best-time-to-buy-and-sell-stock',
  title: 'Best Time to Buy and Sell Stock',
  difficulty: InterviewDifficulty.MID,
  topics: ['array', 'dp'],
  description: `You're given an array \`prices\` where \`prices[i]\` is the price of a given stock on day \`i\`.

You want to maximise your profit by choosing a **single day** to buy one stock and choosing a **different day in the future** to sell it. Return the maximum profit you can achieve, or \`0\` if no profit is possible.`,
  examples: [
    {
      input: 'prices = [7, 1, 5, 3, 6, 4]',
      output: '5',
      explanation: 'Buy on day 2 (price = 1), sell on day 5 (price = 6). Profit = 5.',
    },
    {
      input: 'prices = [7, 6, 4, 3, 1]',
      output: '0',
      explanation: 'No transaction is profitable.',
    },
    { input: 'prices = [1, 2]', output: '1' },
  ],
  constraints: ['1 ≤ prices.length ≤ 10⁵', '0 ≤ prices[i] ≤ 10⁴'],
  starterCode: {
    javascript: jsStarter('prices', ' * @param {number[]} prices', '@return {number}', '0'),
    typescript: tsStarter('prices: number[]', 'number', '0'),
    python: pythonStarter('prices: list[int]', 'int', '0'),
  },
  referenceSolution: {
    javascript: `function solution(prices) {
  let minPrice = Infinity, maxProfit = 0;
  for (const p of prices) {
    if (p < minPrice) minPrice = p;
    else if (p - minPrice > maxProfit) maxProfit = p - minPrice;
  }
  return maxProfit;
}`,
  },
  testCases: [
    { input: [[7, 1, 5, 3, 6, 4]], expected: 5, isHidden: false, ordinal: 1 },
    { input: [[7, 6, 4, 3, 1]], expected: 0, isHidden: false, ordinal: 2 },
    { input: [[1, 2]], expected: 1, isHidden: false, ordinal: 3 },
    { input: [[1]], expected: 0, isHidden: true, ordinal: 4 },
    { input: [[2, 1, 4]], expected: 3, isHidden: true, ordinal: 5 },
    { input: [[3, 2, 6, 5, 0, 3]], expected: 4, isHidden: true, ordinal: 6 },
    { input: [[5, 5, 5, 5]], expected: 0, isHidden: true, ordinal: 7 },
    { input: [[1, 2, 3, 4, 5, 6]], expected: 5, isHidden: true, ordinal: 8 },
    {
      // Monotonic-descending then jump — confirms the candidate isn't
      // resetting minPrice incorrectly.
      input: [[8, 6, 4, 2, 10]],
      expected: 8,
      isHidden: true,
      ordinal: 9,
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Problem 6 — Valid Anagram (Mid · string, hashmap)
// ─────────────────────────────────────────────────────────────────────────────

const VALID_ANAGRAM: SeedProblem = {
  slug: 'valid-anagram',
  title: 'Valid Anagram',
  difficulty: InterviewDifficulty.MID,
  topics: ['string', 'hashmap'],
  description: `Given two strings \`s\` and \`t\`, return \`true\` if \`t\` is an anagram of \`s\` and \`false\` otherwise.

An **anagram** is a word formed by rearranging the letters of another, using all the original letters exactly once.

For this problem the inputs are lowercase English letters only.`,
  examples: [
    { input: 's = "anagram", t = "nagaram"', output: 'true' },
    { input: 's = "rat", t = "car"', output: 'false' },
    { input: 's = "a", t = "a"', output: 'true' },
  ],
  constraints: [
    '1 ≤ s.length, t.length ≤ 5 · 10⁴',
    's and t consist of lowercase English letters only.',
  ],
  starterCode: {
    javascript: jsStarter(
      's, t',
      ' * @param {string} s\n * @param {string} t',
      '@return {boolean}',
      'false',
    ),
    typescript: tsStarter('s: string, t: string', 'boolean', 'false'),
    python: pythonStarter('s: str, t: str', 'bool', 'False'),
  },
  referenceSolution: {
    javascript: `function solution(s, t) {
  if (s.length !== t.length) return false;
  const counts = new Map();
  for (const c of s) counts.set(c, (counts.get(c) ?? 0) + 1);
  for (const c of t) {
    if (!counts.has(c)) return false;
    counts.set(c, counts.get(c) - 1);
    if (counts.get(c) < 0) return false;
  }
  return true;
}`,
  },
  testCases: [
    { input: ['anagram', 'nagaram'], expected: true, isHidden: false, ordinal: 1 },
    { input: ['rat', 'car'], expected: false, isHidden: false, ordinal: 2 },
    { input: ['a', 'a'], expected: true, isHidden: false, ordinal: 3 },
    { input: ['a', 'b'], expected: false, isHidden: true, ordinal: 4 },
    { input: ['listen', 'silent'], expected: true, isHidden: true, ordinal: 5 },
    { input: ['hello', 'world'], expected: false, isHidden: true, ordinal: 6 },
    { input: ['ab', 'ba'], expected: true, isHidden: true, ordinal: 7 },
    { input: ['aabb', 'abab'], expected: true, isHidden: true, ordinal: 8 },
    { input: ['abc', 'abcd'], expected: false, isHidden: true, ordinal: 9 },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Problem 7 — Container With Most Water (Mid · array, two-pointer)
// ─────────────────────────────────────────────────────────────────────────────

const CONTAINER_WITH_MOST_WATER: SeedProblem = {
  slug: 'container-with-most-water',
  title: 'Container With Most Water',
  difficulty: InterviewDifficulty.MID,
  topics: ['array', 'two-pointer'],
  description: `You're given an integer array \`heights\` of length \`n\`. Each value represents the height of a vertical line drawn from \`x = i\` to \`(i, heights[i])\`.

Find two lines that together with the x-axis form a container that holds the most water. Return the maximum amount of water the container can store.

Note that you cannot slant the container.`,
  examples: [
    {
      input: 'heights = [1, 8, 6, 2, 5, 4, 8, 3, 7]',
      output: '49',
      explanation: 'The lines at indices 1 and 8 form a container of width 7 and height min(8, 7) = 7, area 49.',
    },
    { input: 'heights = [1, 1]', output: '1' },
    { input: 'heights = [4, 3, 2, 1, 4]', output: '16' },
  ],
  constraints: ['2 ≤ heights.length ≤ 10⁵', '0 ≤ heights[i] ≤ 10⁴'],
  starterCode: {
    javascript: jsStarter('heights', ' * @param {number[]} heights', '@return {number}', '0'),
    typescript: tsStarter('heights: number[]', 'number', '0'),
    python: pythonStarter('heights: list[int]', 'int', '0'),
  },
  referenceSolution: {
    javascript: `function solution(heights) {
  let l = 0, r = heights.length - 1, best = 0;
  while (l < r) {
    const area = Math.min(heights[l], heights[r]) * (r - l);
    if (area > best) best = area;
    if (heights[l] < heights[r]) l++; else r--;
  }
  return best;
}`,
  },
  testCases: [
    { input: [[1, 8, 6, 2, 5, 4, 8, 3, 7]], expected: 49, isHidden: false, ordinal: 1 },
    { input: [[1, 1]], expected: 1, isHidden: false, ordinal: 2 },
    { input: [[4, 3, 2, 1, 4]], expected: 16, isHidden: false, ordinal: 3 },
    { input: [[1, 2, 1]], expected: 2, isHidden: true, ordinal: 4 },
    { input: [[2, 3, 4, 5, 18, 17, 6]], expected: 17, isHidden: true, ordinal: 5 },
    { input: [[1, 2, 4, 3]], expected: 4, isHidden: true, ordinal: 6 },
    {
      // Tall outer pair beats taller inner pair — checks correct
      // two-pointer logic vs naive "always pick the tallest".
      input: [[10, 0, 0, 0, 10]],
      expected: 40,
      isHidden: true,
      ordinal: 7,
    },
    { input: [[0, 0, 0]], expected: 0, isHidden: true, ordinal: 8 },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Problem 8 — Longest Substring Without Repeating Characters
// (Mid · string, sliding-window)
// ─────────────────────────────────────────────────────────────────────────────

const LONGEST_SUBSTRING_WITHOUT_REPEATING: SeedProblem = {
  slug: 'longest-substring-without-repeating-characters',
  title: 'Longest Substring Without Repeating Characters',
  difficulty: InterviewDifficulty.MID,
  topics: ['string', 'sliding-window', 'hashmap'],
  description: `Given a string \`s\`, find the **length of the longest substring** without repeating characters.`,
  examples: [
    { input: 's = "abcabcbb"', output: '3', explanation: 'The answer is "abc", length 3.' },
    { input: 's = "bbbbb"', output: '1', explanation: 'The answer is "b".' },
    { input: 's = "pwwkew"', output: '3', explanation: 'The answer is "wke". Note "pwke" is a subsequence, not a substring.' },
  ],
  constraints: [
    '0 ≤ s.length ≤ 5 · 10⁴',
    's consists of printable ASCII characters.',
  ],
  starterCode: {
    javascript: jsStarter('s', ' * @param {string} s', '@return {number}', '0'),
    typescript: tsStarter('s: string', 'number', '0'),
    python: pythonStarter('s: str', 'int', '0'),
  },
  referenceSolution: {
    javascript: `function solution(s) {
  const lastSeen = new Map();
  let start = 0, best = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (lastSeen.has(c) && lastSeen.get(c) >= start) {
      start = lastSeen.get(c) + 1;
    }
    lastSeen.set(c, i);
    if (i - start + 1 > best) best = i - start + 1;
  }
  return best;
}`,
  },
  testCases: [
    { input: ['abcabcbb'], expected: 3, isHidden: false, ordinal: 1 },
    { input: ['bbbbb'], expected: 1, isHidden: false, ordinal: 2 },
    { input: ['pwwkew'], expected: 3, isHidden: false, ordinal: 3 },
    { input: [''], expected: 0, isHidden: true, ordinal: 4 },
    { input: [' '], expected: 1, isHidden: true, ordinal: 5 },
    { input: ['au'], expected: 2, isHidden: true, ordinal: 6 },
    { input: ['dvdf'], expected: 3, isHidden: true, ordinal: 7 },
    { input: ['anviaj'], expected: 5, isHidden: true, ordinal: 8 },
    { input: ['tmmzuxt'], expected: 5, isHidden: true, ordinal: 9 },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Problem 9 — Product of Array Except Self (Senior · array)
// ─────────────────────────────────────────────────────────────────────────────

const PRODUCT_OF_ARRAY_EXCEPT_SELF: SeedProblem = {
  slug: 'product-of-array-except-self',
  title: 'Product of Array Except Self',
  difficulty: InterviewDifficulty.SENIOR,
  topics: ['array', 'prefix-sum'],
  description: `Given an integer array \`nums\`, return an array \`answer\` such that \`answer[i]\` is equal to the product of all the elements of \`nums\` except \`nums[i]\`.

The product of any prefix or suffix of \`nums\` is guaranteed to fit in a 32-bit integer.

You must write an algorithm that runs in **O(n) time** and **without using the division operator**.`,
  examples: [
    { input: 'nums = [1, 2, 3, 4]', output: '[24, 12, 8, 6]' },
    {
      input: 'nums = [-1, 1, 0, -3, 3]',
      output: '[0, 0, 9, 0, 0]',
      explanation: 'Once one element is zero, all positions except that one have product zero.',
    },
    { input: 'nums = [2, 3, 4]', output: '[12, 8, 6]' },
  ],
  constraints: [
    '2 ≤ nums.length ≤ 10⁵',
    '-30 ≤ nums[i] ≤ 30',
    'The product of any prefix / suffix fits in a 32-bit signed integer.',
  ],
  starterCode: {
    javascript: jsStarter('nums', ' * @param {number[]} nums', '@return {number[]}', '[]'),
    typescript: tsStarter('nums: number[]', 'number[]', '[]'),
    python: pythonStarter('nums: list[int]', 'list[int]', '[]'),
  },
  referenceSolution: {
    javascript: `function solution(nums) {
  const n = nums.length;
  const out = new Array(n).fill(1);
  let prefix = 1;
  for (let i = 0; i < n; i++) {
    out[i] = prefix;
    prefix *= nums[i];
  }
  let suffix = 1;
  for (let i = n - 1; i >= 0; i--) {
    out[i] *= suffix;
    suffix *= nums[i];
  }
  return out;
}`,
  },
  testCases: [
    { input: [[1, 2, 3, 4]], expected: [24, 12, 8, 6], isHidden: false, ordinal: 1 },
    { input: [[-1, 1, 0, -3, 3]], expected: [0, 0, 9, 0, 0], isHidden: false, ordinal: 2 },
    { input: [[2, 3, 4]], expected: [12, 8, 6], isHidden: false, ordinal: 3 },
    { input: [[1, 1, 1, 1]], expected: [1, 1, 1, 1], isHidden: true, ordinal: 4 },
    { input: [[0, 0]], expected: [0, 0], isHidden: true, ordinal: 5 },
    { input: [[2, 3]], expected: [3, 2], isHidden: true, ordinal: 6 },
    { input: [[-1, 2, -3, 4]], expected: [-24, 12, -8, 6], isHidden: true, ordinal: 7 },
    {
      // Two zeros — every position should be 0.
      input: [[0, 2, 3, 0]],
      expected: [0, 0, 0, 0],
      isHidden: true,
      ordinal: 8,
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Problem 10 — Longest Consecutive Sequence (Senior · array, hashmap)
// ─────────────────────────────────────────────────────────────────────────────

const LONGEST_CONSECUTIVE_SEQUENCE: SeedProblem = {
  slug: 'longest-consecutive-sequence',
  title: 'Longest Consecutive Sequence',
  difficulty: InterviewDifficulty.SENIOR,
  topics: ['array', 'hashmap'],
  description: `Given an unsorted array of integers \`nums\`, return the length of the longest sequence of consecutive integers found inside it.

The sequence must be made of values that, when sorted, would appear without gaps — but the values themselves may be anywhere in \`nums\` and the array is NOT sorted.

You must write an algorithm that runs in **O(n)** time on average. A sort-based O(n log n) solution will fail the time-limit budget on the large hidden case.`,
  examples: [
    {
      input: 'nums = [100, 4, 200, 1, 3, 2]',
      output: '4',
      explanation: 'The longest consecutive sequence is [1, 2, 3, 4].',
    },
    {
      input: 'nums = [0, 3, 7, 2, 5, 8, 4, 6, 0, 1]',
      output: '9',
      explanation: '[0, 1, 2, 3, 4, 5, 6, 7, 8].',
    },
    { input: 'nums = []', output: '0' },
  ],
  constraints: ['0 ≤ nums.length ≤ 10⁵', '-10⁹ ≤ nums[i] ≤ 10⁹'],
  starterCode: {
    javascript: jsStarter('nums', ' * @param {number[]} nums', '@return {number}', '0'),
    typescript: tsStarter('nums: number[]', 'number', '0'),
    python: pythonStarter('nums: list[int]', 'int', '0'),
  },
  referenceSolution: {
    javascript: `function solution(nums) {
  const set = new Set(nums);
  let best = 0;
  for (const n of set) {
    // Only start counting from the LEFTMOST value in a sequence;
    // skip values whose predecessor exists.
    if (set.has(n - 1)) continue;
    let length = 1;
    while (set.has(n + length)) length++;
    if (length > best) best = length;
  }
  return best;
}`,
  },
  testCases: [
    { input: [[100, 4, 200, 1, 3, 2]], expected: 4, isHidden: false, ordinal: 1 },
    { input: [[0, 3, 7, 2, 5, 8, 4, 6, 0, 1]], expected: 9, isHidden: false, ordinal: 2 },
    { input: [[]], expected: 0, isHidden: false, ordinal: 3 },
    { input: [[1]], expected: 1, isHidden: true, ordinal: 4 },
    { input: [[1, 2, 0, 1]], expected: 3, isHidden: true, ordinal: 5 },
    {
      input: [[9, 1, 4, 7, 3, -1, 0, 5, 8, -1, 6]],
      expected: 7,
      isHidden: true,
      ordinal: 6,
    },
    { input: [[1, 2, 3, 4, 5]], expected: 5, isHidden: true, ordinal: 7 },
    {
      input: [[100, 99, 98, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
      expected: 10,
      isHidden: true,
      ordinal: 8,
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Bank — order matters for first-match auto-assignment fallback
// ─────────────────────────────────────────────────────────────────────────────

const PROBLEMS_TO_SEED: SeedProblem[] = [
  REVERSE_STRING,
  TWO_SUM,
  VALID_PALINDROME,
  CONTAINS_DUPLICATE,
  BEST_TIME_TO_BUY_SELL_STOCK,
  VALID_ANAGRAM,
  CONTAINER_WITH_MOST_WATER,
  LONGEST_SUBSTRING_WITHOUT_REPEATING,
  PRODUCT_OF_ARRAY_EXCEPT_SELF,
  LONGEST_CONSECUTIVE_SEQUENCE,
];

async function main() {
  const prisma = new PrismaClient();
  try {
    for (const p of PROBLEMS_TO_SEED) {
      const typed = typedStarters(p.slug);
      const starterCode = {
        ...p.starterCode,
        ...typed.starterCode,
      };
      const typeSignatures = typed.typeSignatures;
      // Slug-keyed upsert. Re-running the script replaces the row's
      // body + nukes/recreates test cases so ordinals/expected don't
      // drift if we tweak a problem.
      const existing = await prisma.codingProblem.findUnique({
        where: { slug: p.slug },
      });
      if (existing) {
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
            starterCode,
            typeSignatures,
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
        console.log(`✓ Updated problem "${p.slug}" (${p.difficulty})`);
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
            starterCode,
            typeSignatures,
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
        console.log(`✓ Created problem "${p.slug}" (${p.difficulty})`);
      }
    }
    const totals = await prisma.codingProblem.groupBy({
      by: ['difficulty'],
      _count: { _all: true },
    });
    console.log(
      '\nBank totals:',
      totals.map((t) => `${t.difficulty}=${t._count._all}`).join(' '),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
