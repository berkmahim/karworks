import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import {
  CodingLanguage,
  ExecutionStatus,
  PISTON_LANGUAGE_MAPPING,
  PISTON_SOURCE_FILENAMES,
  PistonExecutePayload,
  PistonExecuteResponse,
  deriveExecutionStatus,
} from './executor.types';

/**
 * Normalised execution result surfaced to the rest of the backend. The
 * downstream submission service joins these with the test-case expected
 * outputs to produce per-test pass/fail.
 *
 * Shape was originally designed around Judge0's response model; we
 * deliberately kept it unchanged across the swap to Piston so nothing
 * outside this module had to know the swap happened.
 */
export interface ExecutionResult {
  status: ExecutionStatus;
  /** stdout bytes from the candidate's program. */
  stdout: string;
  /** stderr bytes, truncated to 4KB to keep payloads sane. */
  stderr: string;
  /** Compiler output — only meaningful for Java/TS/Go/C#. */
  compileOutput: string;
  /**
   * Wall-clock runtime in milliseconds, as reported by Piston's nsjail
   * accounting. Falls back to a backend-measured `Date.now()` window
   * when Piston doesn't surface a value (rare — happens only on
   * compile-stage failures where the run never starts).
   */
  runtimeMs: number | null;
  /**
   * Peak memory in KB, as reported by Piston. Piston returns bytes; we
   * convert at the boundary so callers can ignore the unit detail.
   */
  memoryKb: number | null;
}

/**
 * ExecutorService is the only thing in the backend that talks to the
 * code-execution sandbox. Everything else (submission service, problem
 * seeding) goes through `runCode()`.
 *
 * Current backend: Piston (engineer-man/piston). Public API designed to
 * survive an executor swap — see history: we shipped this on Judge0
 * first, then moved to Piston when Judge0's sandbox failed on Apple
 * Silicon. Nothing outside this module changed.
 *
 * Sandbox guarantees we rely on Piston for:
 *   - nsjail-isolated execution per submission (no host filesystem
 *     access)
 *   - tmpfs-backed /piston/jobs (each submission is wiped)
 *   - Per-submission wall-time + memory caps (we set run_timeout)
 *   - No network unless Piston is explicitly configured to allow it
 *     (default: off — candidate code cannot phone home)
 */
@Injectable()
export class ExecutorService {
  private readonly logger = new Logger(ExecutorService.name);
  private runtimeCache: Promise<Set<string> | null> | null = null;

  /** Bytes — anything above this gets truncated before persistence. */
  private static readonly STDIO_TRUNCATE_BYTES = 4096;

  /**
   * Wall-clock budget for the candidate's RUN step in milliseconds.
   * Piston's HARD MAX in the default container is 3000ms; sending
   * higher values gets rejected with a 400 ("run_timeout cannot
   * exceed the configured limit of 3000"). If we ever genuinely need
   * more, raise it on Piston itself via the `PISTON_RUN_CPU_TIME`
   * env var on the karworks-piston container in docker-compose.yml.
   *
   * 3s is comfortably enough for typical interview problems even
   * with O(n²) on N=1000 hidden cases.
   */
  private static readonly RUN_TIMEOUT_MS = 3000;

  /**
   * Compile-step budget in milliseconds. Piston's HARD MAX in the
   * default container is 10000ms; same caveat as RUN_TIMEOUT_MS — to
   * go higher, set `PISTON_COMPILE_TIMEOUT` on the Piston container.
   * 10s is enough for Java + TypeScript cold-compile on Docker
   * Desktop's Linux VM.
   */
  private static readonly COMPILE_TIMEOUT_MS = 10_000;

  /**
   * Execute a candidate program with optional stdin. Returns once
   * Piston responds — the API is synchronous so we don't poll.
   */
  async runCode(
    language: CodingLanguage,
    sourceCode: string,
    stdin: string | undefined = undefined,
  ): Promise<ExecutionResult> {
    const baseUrl = this.requireEnv('PISTON_BASE_URL');
    const mapping = PISTON_LANGUAGE_MAPPING[language];
    const filename = PISTON_SOURCE_FILENAMES[language];
    await this.assertRuntimeAvailable(baseUrl, language);

    const payload: PistonExecutePayload = {
      language: mapping.language,
      version: mapping.version,
      files: [{ name: filename, content: sourceCode }],
      ...(stdin !== undefined ? { stdin } : {}),
      run_timeout: ExecutorService.RUN_TIMEOUT_MS,
      compile_timeout: ExecutorService.COMPILE_TIMEOUT_MS,
    };

    const t0 = Date.now();
    const response = await this.execute(baseUrl, payload);
    const elapsedMs = Date.now() - t0;

    // Diagnostic logging on non-trivial outcomes. Same idea we had
    // with Judge0 — successful "Accepted" and per-test wrong-answer
    // runs don't need to spam the log, anything else does.
    const status = deriveExecutionStatus(response);
    if (status !== 'success') {
      this.logger.warn(
        `Piston returned status=${status} for language=${language} (${mapping.language}@${mapping.version}). ` +
          `run.code=${response.run.code} run.signal=${response.run.signal ?? 'null'} ` +
          `compile.code=${response.compile?.code ?? 'n/a'} ` +
          `compile.signal=${response.compile?.signal ?? 'n/a'} ` +
          `stderr=${JSON.stringify((response.run.stderr ?? '').slice(0, 200))} ` +
          `compile_stderr=${JSON.stringify((response.compile?.stderr ?? '').slice(0, 200))}`,
      );
    }

    return {
      status,
      stdout: this.truncate(response.run.stdout ?? ''),
      stderr: this.truncate(response.run.stderr ?? ''),
      compileOutput: this.truncate(
        response.compile?.stderr ?? response.compile?.stdout ?? '',
      ),
      // Prefer Piston's reported wall-time when available — it's the
      // nsjail-accounted runtime, not the network roundtrip. Fall back
      // to our manual measurement only when Piston didn't report
      // (compile-only failures, OSS mode quirks).
      runtimeMs: response.run.wall_time ?? elapsedMs,
      // Piston returns memory in BYTES. The /KB conversion gives the
      // UI a number that fits nicely alongside "212 ms · 24.1 MB".
      memoryKb:
        typeof response.run.memory === 'number'
          ? Math.round(response.run.memory / 1024)
          : null,
    };
  }

  // ── HTTP plumbing ────────────────────────────────────────────────────

  /**
   * POST the payload to Piston's `/api/v2/execute` endpoint. Returns
   * the parsed JSON body. Wraps the bare network failure case in our
   * "Code executor is unreachable" message so the user gets actionable
   * text in the UI banner rather than a stack trace.
   */
  private async execute(
    baseUrl: string,
    payload: PistonExecutePayload,
  ): Promise<PistonExecuteResponse> {
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api/v2/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      this.logger.error('Piston /execute network error', error);
      throw new InternalServerErrorException(
        'Code executor is unreachable. Is Piston running? (`docker compose ps`)',
      );
    }

    if (!response.ok) {
      const body = await response.text();
      // Piston returns 400 with a clear `error` JSON body for missing
      // language packages — surface that verbatim so the operator
      // realises they need to run install-piston-runtimes.sh.
      this.logger.error(
        `Piston /execute ${response.status}: ${body.slice(0, 500)}`,
      );
      throw new InternalServerErrorException(
        `Code executor rejected the submission (${response.status}). ${this.extractApiError(body)}`,
      );
    }

    return (await response.json()) as PistonExecuteResponse;
  }

  /**
   * Safety gate for optional Piston runtimes. When `/runtimes` is reachable,
   * fail before submission if our configured language@version is not installed.
   * If the check itself is unavailable, continue to `/execute` so local/dev
   * deployments with older Piston builds still get the normal executor error.
   */
  private async assertRuntimeAvailable(
    baseUrl: string,
    language: CodingLanguage,
  ): Promise<void> {
    const runtimes = await this.fetchRuntimeSet(baseUrl);
    if (runtimes === null) return;

    const mapping = PISTON_LANGUAGE_MAPPING[language];
    const key = this.runtimeKey(mapping.language, mapping.version);
    if (!runtimes.has(key)) {
      throw new InternalServerErrorException(
        `Code executor runtime is not installed for ${language} (${mapping.language}@${mapping.version}). ` +
          'Run the Piston runtime install script before enabling this language.',
      );
    }
  }

  private fetchRuntimeSet(baseUrl: string): Promise<Set<string> | null> {
    this.runtimeCache ??= this.loadRuntimeSet(baseUrl);
    return this.runtimeCache;
  }

  private async loadRuntimeSet(baseUrl: string): Promise<Set<string> | null> {
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api/v2/runtimes`);
    } catch (error) {
      this.logger.warn(
        `Unable to verify Piston runtimes before execution: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
    if (!response.ok) {
      this.logger.warn(
        `Unable to verify Piston runtimes before execution: GET /runtimes returned ${response.status}`,
      );
      return null;
    }

    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) {
      this.logger.warn(
        'Unable to verify Piston runtimes before execution: malformed /runtimes response',
      );
      return null;
    }

    const runtimes = new Set<string>();
    for (const item of payload) {
      if (!this.isRuntimeRecord(item)) continue;
      runtimes.add(this.runtimeKey(item.language, item.version));
      for (const alias of item.aliases ?? []) {
        runtimes.add(this.runtimeKey(alias, item.version));
      }
    }
    return runtimes;
  }

  private isRuntimeRecord(
    value: unknown,
  ): value is { language: string; version: string; aliases?: string[] } {
    if (typeof value !== 'object' || value === null) return false;
    const record = value as Record<string, unknown>;
    const aliases = record.aliases;
    return (
      typeof record.language === 'string' &&
      typeof record.version === 'string' &&
      (aliases === undefined ||
        (Array.isArray(aliases) &&
          aliases.every((alias) => typeof alias === 'string')))
    );
  }

  private runtimeKey(language: string, version: string): string {
    return `${language}@${version}`;
  }

  /**
   * Pull a human-readable error out of Piston's response body. Body
   * shape is `{ message: string }` on 4xx; on other errors it might be
   * plain text. Returns "" when there's nothing useful — keeps the
   * outer message from ending in a trailing "(). " on edge cases.
   */
  private extractApiError(body: string): string {
    try {
      const parsed = JSON.parse(body) as { message?: string };
      if (parsed.message) return parsed.message;
    } catch {
      // Fall through to raw-text shaping.
    }
    return body.slice(0, 200);
  }

  private truncate(s: string): string {
    if (s.length <= ExecutorService.STDIO_TRUNCATE_BYTES) return s;
    return s.slice(0, ExecutorService.STDIO_TRUNCATE_BYTES) + '\n…(truncated)';
  }

  private requireEnv(name: string): string {
    const value = process.env[name];
    if (!value) {
      throw new InternalServerErrorException(
        `${name} is not configured — check backend/.env`,
      );
    }
    return value;
  }
}
