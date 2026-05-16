/**
 * Executor-backend-specific types. Today the backend is Piston; if we
 * ever swap it again, only this module + `executor.service.ts` change.
 *
 * Design constraint that makes the abstraction work: everything outside
 * this module sees `runCode(language, source, stdin)` returning a
 * normalised `ExecutionResult`. Backend-specific concerns
 * (numeric IDs, polling, sync-vs-async, status-code enumerations) never
 * leak across the boundary.
 */

/**
 * Languages we support in v1. Maps our canonical lowercase slug → the
 * (language, version) pair Piston needs to route the submission. These
 * MUST match versions actually installed via
 * `scripts/install-piston-runtimes.sh`; running an /execute call with
 * an uninstalled (language, version) returns an explicit
 * "runtime is unknown" error from Piston.
 *
 * **Piston quirk worth knowing about**: the install endpoint
 * (`POST /api/v2/packages`) accepts `language: "node"`, but Piston
 * REGISTERS the runtime under `language: "javascript"` with `node` only
 * as an alias. The execute endpoint accepts only the registered name —
 * so the value here MUST match what `GET /api/v2/runtimes` returns,
 * NOT what was used to install. Lesson learned the hard way; don't
 * "fix" `javascript` back to `node`.
 *
 * Picking versions: stable, widely-deployed releases over latest.
 * Adventurous candidates can use Node 20's fetch() and it just works;
 * conservative ones get a familiar Python 3.12.
 */
export const PISTON_LANGUAGE_MAPPING = {
  javascript: { language: 'javascript', version: '20.11.1' },
  typescript: { language: 'typescript', version: '5.0.3' },
  python: { language: 'python', version: '3.12.0' },
  java: { language: 'java', version: '15.0.2' },
  go: { language: 'go', version: '1.16.2' },
  // C# is deferred until Phase B — Piston's catalog has csharp.net at
  // 5.0.201 (not 6.12.0 as I originally pinned), but no Phase A problem
  // ships C# starter code so the option doesn't surface in the picker.
  // Re-enable after verifying with:
  //   curl -s http://localhost:2000/api/v2/packages \
  //     | jq '.[] | select(.language | test("csharp|dotnet"; "i"))'
} as const satisfies Record<string, { language: string; version: string }>;

export type CodingLanguage = keyof typeof PISTON_LANGUAGE_MAPPING;

/**
 * Every language Piston has a runtime for. Use for "could we, in
 * principle, execute this?" checks. Today these are js / ts / python /
 * java / go.
 */
export const PISTON_RUNTIME_LANGUAGES: readonly CodingLanguage[] = Object.keys(
  PISTON_LANGUAGE_MAPPING,
) as CodingLanguage[];

/**
 * The subset of PISTON_RUNTIME_LANGUAGES that we ACTUALLY support
 * end-to-end — i.e. we've written a test-runner harness for it that
 * wraps the candidate's `solution` function, invokes it against each
 * test case, and emits the JSON-line protocol the submission service
 * parses.
 *
 * Why have TWO constants instead of one?
 *   - The harness is the bottleneck for typed languages. Java/Go can
 *     execute fine (`runCode` will happily compile + run them), but
 *     the harness needs a per-problem typed signature schema to
 *     deserialise JSON args into concrete types. That's Phase C work.
 *   - During Phase C, we want the picker UI to start surfacing Java
 *     as the harnesses light up — but the validator at the API
 *     boundary must keep rejecting Java submissions until the
 *     harness ships. Two constants give us a clean flip point.
 *
 * **This** is what every external surface (DTO validators, picker UI,
 * recruiter dashboards) should reference. PISTON_RUNTIME_LANGUAGES is
 * for internal "would the executor handle this" reasoning only.
 */
export const HARNESS_SUPPORTED_LANGUAGES: readonly CodingLanguage[] = [
  'javascript',
  'typescript',
  'python',
] as const;

/**
 * @deprecated Re-export for back-compat with callers that imported
 * `SUPPORTED_LANGUAGES`. New code should pick either
 * `PISTON_RUNTIME_LANGUAGES` (executor-level) or
 * `HARNESS_SUPPORTED_LANGUAGES` (user-facing) explicitly.
 */
export const SUPPORTED_LANGUAGES = HARNESS_SUPPORTED_LANGUAGES;

/**
 * Per-language source-file name. Piston needs a hint about the file
 * extension because some compilers (Java in particular) refuse to
 * compile a file whose name doesn't match its `public class` body.
 *
 * For Java we use `Main.java` — every harness in this codebase will
 * declare `public class Main` so the filename matches. The other
 * languages don't care but we pin sensible names for stack-trace
 * readability when something goes wrong.
 */
export const PISTON_SOURCE_FILENAMES: Record<CodingLanguage, string> = {
  javascript: 'main.js',
  typescript: 'main.ts',
  python: 'main.py',
  java: 'Main.java',
  go: 'main.go',
  // csharp: 'Main.cs',  — re-enable when csharp.net is back in the mapping
};

/**
 * Normalised status surfaced to the rest of the backend. Same set we
 * had under Judge0 — keeps `CodingSubmissionService` and downstream
 * code unchanged across the executor swap.
 */
export type ExecutionStatus =
  | 'success'
  | 'wrong_answer'
  | 'time_limit'
  | 'compile_error'
  | 'runtime_error'
  | 'internal_error';

/**
 * Raw response shape from `POST /api/v2/execute`. Piston is documented
 * at https://piston.readthedocs.io/en/latest/api-v2/ — the fields we
 * care about:
 *
 *   - `run.code` — exit status (0 ok, non-zero runtime error)
 *   - `run.signal` — set when OS killed the process. `SIGKILL` from
 *     our wall-time budget; `SIGSEGV` etc. for memory faults
 *   - `compile.*` — only present for compiled languages
 *     (Java, Go, C#, TypeScript). Missing for Python/JavaScript.
 */
export interface PistonExecuteResponse {
  language: string;
  version: string;
  run: {
    stdout: string;
    stderr: string;
    /** Exit code. Null when killed by signal. */
    code: number | null;
    /** Signal name when killed (`SIGKILL`, `SIGSEGV`, …). */
    signal: string | null;
    /** stdout + stderr concatenated. We prefer the split fields. */
    output: string;
    /**
     * Peak memory in BYTES (not KB — Piston returns raw bytes despite
     * the name suggesting otherwise). Convert to KB at the boundary.
     * Reported as a useful approximation; isolated nsjail accounting is
     * not 100% precise but it's good enough for "did your solution
     * blow the budget" feedback.
     */
    memory?: number;
    /** CPU time consumed in ms. */
    cpu_time?: number;
    /** Wall-clock runtime in ms. We surface this as `runtimeMs`. */
    wall_time?: number;
    /** Free-text status / error message when present. Usually null. */
    message?: string | null;
    /** Coarse status string; usually null in OSS mode. */
    status?: string | null;
  };
  compile?: {
    stdout: string;
    stderr: string;
    code: number | null;
    signal: string | null;
    output: string;
    memory?: number;
    cpu_time?: number;
    wall_time?: number;
    message?: string | null;
    status?: string | null;
  };
}

/**
 * Body for `POST /api/v2/execute`. Just the fields we send.
 */
export interface PistonExecutePayload {
  language: string;
  version: string;
  files: Array<{ name?: string; content: string }>;
  /** Piped to stdin. Empty string when unused. */
  stdin?: string;
  /** Compile-step wall budget in ms. Default 10000; capped at 60000. */
  compile_timeout?: number;
  /** Run-step wall budget in ms. Default 3000; we bump to 5000. */
  run_timeout?: number;
}

/**
 * Derive our normalised status from Piston's split run/compile output.
 *
 * Order matters:
 *   1. Compile failure → compile_error (defensive — Piston usually
 *      omits `run.*` when compile fails, but we check first anyway).
 *   2. `SIGKILL` → time_limit (we set run_timeout, so SIGKILL is
 *      almost always the wall-time killer).
 *   3. Other signal → runtime_error (SIGSEGV, SIGABRT, etc.).
 *   4. Non-zero exit code → runtime_error.
 *   5. Otherwise → success. "Wrong answer" is a per-test concern that
 *      our submission service handles by comparing harness output
 *      against expected values — Piston has no notion of it.
 */
export function deriveExecutionStatus(
  response: PistonExecuteResponse,
): ExecutionStatus {
  if (
    response.compile &&
    response.compile.code !== 0 &&
    response.compile.code !== null
  ) {
    return 'compile_error';
  }
  if (response.compile?.signal) {
    // Compile timed out / OOM'd — surface as compile_error so the UI
    // shows the compile-output banner instead of a confusing runtime
    // signal.
    return 'compile_error';
  }
  if (response.run.signal === 'SIGKILL') {
    return 'time_limit';
  }
  if (response.run.signal) {
    return 'runtime_error';
  }
  if (response.run.code !== 0 && response.run.code !== null) {
    return 'runtime_error';
  }
  return 'success';
}
