import type { HarnessTestInput } from './common';

/**
 * Function-signature harness for TypeScript submissions.
 *
 * Piston's TypeScript runtime does **full type-checking** via `tsc`
 * (not just transpile). That means the harness can't reference Node
 * globals like `process` or `process.hrtime` — `@types/node` isn't
 * installed in Piston's TS environment and the build would fail with
 * `TS2580: Cannot find name 'process'`.
 *
 * To stay portable across whatever Piston's TS sandbox ships with, the
 * harness uses ONLY globals declared in `lib.es2020.d.ts` /
 * `lib.dom.d.ts`:
 *   - `console.log(x)` instead of `process.stdout.write(x + "\\n")`
 *   - `Date.now()` instead of `process.hrtime.bigint()`
 *     (millisecond precision — plenty for per-test timing display)
 *   - `globalThis` instead of `module.exports` (the candidate can
 *     assign there if they want, or just declare a top-level
 *     `function solution`)
 *
 * The candidate's own code lives above the harness section and can
 * freely use Node globals — those will fail to type-check, but that's
 * a candidate-side concern. Our job is to keep the HARNESS portable.
 */
export function buildTypeScriptHarness(
  candidateSource: string,
  tests: HarnessTestInput[],
): string {
  const testsJson = JSON.stringify(tests);

  return `${candidateSource}

// ─────────────── HARNESS (do not edit, evaluator-injected) ───────────────
// @ts-nocheck
// \`solution\` was declared at the top level by the candidate above; in
// TypeScript's CommonJS output it stays scoped to the module, NOT to
// globalThis — so we reference it by name here. @ts-nocheck stops the
// compiler from flagging "Cannot find name 'solution'" when the file
// is being checked WITHOUT the candidate's source above.
;(function __runHarness() {
  const __TESTS = ${testsJson};
  // typeof guard works even if \`solution\` is undeclared at runtime,
  // because typeof on an undeclared identifier returns "undefined"
  // (one of the few exceptions to the ReferenceError rule).
  const fn = (typeof solution === "function") ? solution
           : (typeof exports !== "undefined" && exports.solution) ? exports.solution
           : null;
  if (typeof fn !== "function") {
    console.log(JSON.stringify({
      __harnessError: true,
      message: "No \`solution\` function found. Make sure your function is named \`solution\`.",
    }));
    return;
  }
  for (const t of __TESTS) {
    const start = Date.now();
    let result, errorMessage = null;
    try {
      result = fn(...t.args);
    } catch (err: any) {
      errorMessage = err && err.stack ? String(err.stack).split("\\n").slice(0, 4).join("\\n") : String(err);
    }
    const end = Date.now();
    const runtimeMs = end - start;
    console.log(JSON.stringify({
      id: t.id,
      output: errorMessage === null ? __safeStringify(result) : null,
      error: errorMessage,
      runtimeMs,
    }));
  }
  function __safeStringify(v: any) {
    try { return JSON.stringify(v); } catch (_) { return String(v); }
  }
})();
`;
}
