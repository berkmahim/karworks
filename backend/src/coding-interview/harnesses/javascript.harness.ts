/**
 * Function-signature harness for JavaScript / Node.js submissions.
 *
 * **What this does:**
 *   1. Wraps the candidate's source with a thin runner.
 *   2. The runner reads test inputs from a known location (we inject them
 *      as a literal JSON block, not stdin — simpler, avoids parsing
 *      issues with multiline inputs).
 *   3. Calls the candidate's exported function with each input, captures
 *      the return value, and emits one JSON line per test result on
 *      stdout.
 *   4. The submission service parses those lines and joins them with the
 *      expected outputs to produce per-test pass/fail.
 *
 * **Why JSON-line output instead of one-test-per-execute-call?**
 *   Each /execute call has 100-300ms overhead (request roundtrip plus
 *   sandbox setup). For a problem with 10 test cases that's 1-3 seconds
 *   of pure overhead even before the candidate's code runs. Bundling
 *   all tests into one submission keeps the iteration loop snappy.
 *
 * **Why JSON-line output instead of "fail fast on first wrong answer"?**
 *   Candidates want to know which subset of cases passed — not just
 *   "test 3 failed". Running every case is the only way to give partial
 *   feedback ("you pass small inputs but time out on the 10^4 case").
 *
 * **Function name convention:** the candidate exports a function named
 * `solution` — the harness imports it and invokes it. We use `solution`
 * (not the problem-specific name like `twoSum`) so the harness is truly
 * problem-agnostic. Starter code maps `solution` to the problem's
 * canonical name via a one-line alias.
 */

export interface HarnessTestInput {
  /** Stable id for this test case (matches CodingProblemTestCase.id). */
  id: string;
  /**
   * Args to call the candidate's function with, in declaration order.
   * For `twoSum(nums, target)` with nums=[2,7,11,15] target=9 →
   * `args = [[2,7,11,15], 9]`.
   */
  args: unknown[];
}

/**
 * Produce the full source string we'll send to the executor for a
 * JavaScript submission. Concatenates the candidate's code + the bundled
 * runner + the test-case payload.
 */
export function buildJavaScriptHarness(
  candidateSource: string,
  tests: HarnessTestInput[],
): string {
  // The candidate's code is appended verbatim; we control where the
  // function reference comes from (`solution`). They can write CommonJS
  // or just declare `function solution() {}` at top level — both work
  // because the runner falls back to the global if no module.exports.
  const testsJson = JSON.stringify(tests);

  return `${candidateSource}

// ─────────────── HARNESS (do not edit, evaluator-injected) ───────────────
// Runs the candidate's \`solution\` function against each test case and
// emits one JSON line per case so the backend can parse per-test results.
;(function __runHarness() {
  const __TESTS = ${testsJson};
  // Resolve the candidate's function from common export shapes.
  // CommonJS export, ES module-like, or just a global declaration.
  const fn =
    (typeof module !== "undefined" && module.exports && (module.exports.solution || module.exports.default)) ||
    (typeof solution !== "undefined" ? solution : null);
  if (typeof fn !== "function") {
    process.stdout.write(JSON.stringify({
      __harnessError: true,
      message: "No \`solution\` function found. Make sure your function is named \`solution\` (or export it as such).",
    }) + "\\n");
    return;
  }
  for (const t of __TESTS) {
    const start = process.hrtime.bigint();
    let result, errorMessage = null;
    try {
      result = fn(...t.args);
    } catch (err) {
      errorMessage = err && err.stack ? String(err.stack).split("\\n").slice(0, 4).join("\\n") : String(err);
    }
    const end = process.hrtime.bigint();
    const runtimeMs = Number(end - start) / 1e6;
    process.stdout.write(JSON.stringify({
      id: t.id,
      // Stringify the result so we can compare structurally on the
      // backend without worrying about JS quirks (NaN, Infinity, etc.).
      output: errorMessage === null ? __safeStringify(result) : null,
      error: errorMessage,
      runtimeMs: Math.round(runtimeMs * 100) / 100,
    }) + "\\n");
  }
  function __safeStringify(v) {
    try { return JSON.stringify(v); } catch (_) { return String(v); }
  }
})();
`;
}

/**
 * Parse the executor's stdout into per-test result objects. Each line is
 * one JSON record produced by the harness; lines that aren't valid JSON
 * are dropped (some runtimes append a trailing newline or warning).
 */
export interface ParsedTestOutput {
  id: string;
  /** JSON-stringified return value, or null when the candidate threw. */
  output: string | null;
  /** First few stack lines when the candidate threw, otherwise null. */
  error: string | null;
  runtimeMs: number;
}

export function parseHarnessOutput(stdout: string): ParsedTestOutput[] {
  const lines = stdout.split('\n').map((l) => l.trim()).filter(Boolean);
  const out: ParsedTestOutput[] = [];
  for (const line of lines) {
    try {
      const parsed = JSON.parse(line) as Partial<ParsedTestOutput> & {
        __harnessError?: boolean;
        message?: string;
      };
      if (parsed.__harnessError) {
        // Surface harness-level errors as a synthetic single test so the
        // candidate at least sees what went wrong.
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
      // Non-JSON line — usually trailing console.log noise. Skip.
    }
  }
  return out;
}
