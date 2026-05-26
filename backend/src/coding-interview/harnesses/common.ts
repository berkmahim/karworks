/**
 * Cross-language types + parser shared by every per-language harness.
 *
 * The contract every harness MUST honour:
 *   1. Read a fixed list of test cases (we inject them as a literal in
 *      the source, no stdin).
 *   2. Invoke the candidate's `solution(...)` function once per case.
 *   3. Emit ONE LINE of JSON to stdout per case with this exact shape:
 *        { "id": "<testCaseId>",
 *          "output": "<JSON-stringified return value, or null on error>",
 *          "error":  "<string with stack, or null on success>",
 *          "runtimeMs": <number> }
 *   4. Catch all exceptions — a candidate throwing on test 3 must not
 *      prevent tests 4..N from running.
 *
 * The "one JSON object per line" protocol is what makes the parser
 * language-agnostic. Whether the runtime is V8, ts-node, or CPython
 * doesn't matter — they all write the same shape.
 */

export interface HarnessTestInput {
  /** Stable id (matches CodingProblemTestCase.id). */
  id: string;
  /**
   * Args to pass to `solution(...)` in declaration order. For
   * `twoSum(nums, target)` with nums=[2,7,11,15] target=9 →
   * `args = [[2,7,11,15], 9]`.
   */
  args: unknown[];
}

export type TypeDescriptor =
  | 'int'
  | 'long'
  | 'double'
  | 'boolean'
  | 'string'
  | 'int[]'
  | 'string[]'
  | 'double[]'
  | 'boolean[]'
  | 'int[][]'
  | 'string[][]';

export interface FunctionTypeSignature {
  params: TypeDescriptor[];
  returns: TypeDescriptor;
}

export interface ParsedTestOutput {
  id: string;
  /** JSON-stringified return value, or null when the candidate threw. */
  output: string | null;
  /** First few stack lines when the candidate threw, otherwise null. */
  error: string | null;
  runtimeMs: number;
}

/**
 * Parse stdout from any harness into per-test result objects. Each line
 * is one JSON record; lines that aren't valid JSON are dropped silently
 * (the candidate's own `console.log` / `print` statements survive
 * inside the parse, so we have to be tolerant of "noise" lines mixed
 * with the harness's signal lines).
 *
 * This function is intentionally language-agnostic — the harness
 * protocol guarantees identical JSON regardless of source language.
 */
export function parseHarnessOutput(stdout: string): ParsedTestOutput[] {
  const lines = stdout
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const out: ParsedTestOutput[] = [];
  for (const line of lines) {
    try {
      const parsed = JSON.parse(line) as Partial<ParsedTestOutput> & {
        __harnessError?: boolean;
        message?: string;
      };
      if (parsed.__harnessError) {
        // Harness-level failure (e.g. candidate didn't define a
        // `solution` function). Surface as a synthetic single test so
        // the candidate at least sees what went wrong.
        out.push({
          id: '__harness',
          output: null,
          error: parsed.message ?? 'Harness error',
          runtimeMs: 0,
        });
        continue;
      }
      if (
        typeof parsed.id === 'string' &&
        typeof parsed.runtimeMs === 'number'
      ) {
        out.push({
          id: parsed.id,
          output: parsed.output ?? null,
          error: parsed.error ?? null,
          runtimeMs: parsed.runtimeMs,
        });
      }
    } catch {
      // Non-JSON line — candidate's own debug print, or trailing
      // newline noise. Skip without breaking the run.
    }
  }
  return out;
}
