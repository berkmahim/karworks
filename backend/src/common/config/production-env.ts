/**
 * Production startup validation.
 *
 * Pure functions, no Nest dependencies — kept testable so we can lock the
 * "what must be set in prod" contract down with unit tests instead of
 * waiting for a deploy to fail.
 */

const REQUIRED_PROD_ENV = [
  'DATABASE_URL',
  'CLERK_SECRET_KEY',
  'FRONTEND_URL',
  // BullMQ-backed evaluation queue; without it the in-process FIFO is the
  // fallback, which loses jobs on every restart and silently splits
  // workload across replicas. Fine for dev/CI, not for prod.
  'REDIS_URL',
  // Gemini powers the post-interview analysis. Without it every
  // evaluation FAILs and recruiter scorecards stay empty.
  'GOOGLE_GEMINI_API_KEY',
  // Clerk webhook signing secret — used by the user/org-membership
  // webhook handler. Booting without it means we'd accept unsigned
  // payloads, which is a hard security regression.
  'CLERK_WEBHOOK_SECRET',
  // AES key for ATS credential encryption-at-rest. The cipher resolves it
  // lazily, so without this an operator can store ATS credentials in the UI
  // and only hit the failure at first sync. ATS ships as a product feature, so
  // require it at boot — a deploy that never uses ATS can set any strong random
  // value. See common/crypto/credential-cipher.ts.
  'ATS_CREDENTIAL_KEY',
] as const;

const REQUIRED_PROD_ONE_OF: { name: string; keys: readonly string[] }[] = [
  // Transactional email transport. EmailService falls back to a logged
  // no-op without one of these set, which silently breaks completion +
  // expiration notifications. Pick one.
  { name: 'email transport', keys: ['RESEND_API_KEY', 'SMTP_URL'] },
];

/** Result of a validation pass — `[]` means OK. */
export type EnvValidationProblem = string;

/**
 * Returns a list of human-readable problems with the current process
 * environment for a production boot. Empty array = ready to boot.
 *
 * Behaviour:
 *  - Skips entirely when `NODE_ENV !== 'production'`.
 *  - Trims values before checking presence (`"   "` is treated as unset).
 *  - Catches the most common deploy footgun: `FRONTEND_URL` still
 *    pointing at localhost.
 */
export function findProductionEnvProblems(
  env: NodeJS.ProcessEnv = process.env,
): EnvValidationProblem[] {
  if (env.NODE_ENV !== 'production') return [];

  const problems: EnvValidationProblem[] = [];

  const missing = REQUIRED_PROD_ENV.filter((key) => !env[key]?.trim());
  if (missing.length > 0) {
    problems.push(`missing required env vars: ${missing.join(', ')}`);
  }

  for (const group of REQUIRED_PROD_ONE_OF) {
    const present = group.keys.filter((key) => env[key]?.trim());
    if (present.length === 0) {
      problems.push(
        `${group.name}: at least one of [${group.keys.join(', ')}] must be set`,
      );
    }
  }

  // Test backdoor: EVAL_FAKE=1 replaces the entire evaluation pipeline with
  // deterministic fixtures (no real transcripts, fixed scores). It exists for
  // the Playwright E2E only — a production process must never boot with it.
  if (env.EVAL_FAKE === '1') {
    problems.push(
      'EVAL_FAKE=1 is set — production would serve fixture evaluations instead of real ones. Unset it.',
    );
  }

  const frontendUrl = env.FRONTEND_URL ?? '';
  if (
    frontendUrl &&
    (frontendUrl.includes('localhost') ||
      frontendUrl.includes('127.0.0.1') ||
      frontendUrl === '*')
  ) {
    problems.push(
      `FRONTEND_URL points at "${frontendUrl}" — production requires a real public origin`,
    );
  }

  return problems;
}

/**
 * Parse `FRONTEND_URL` as a comma-separated origin allowlist for the
 * Express CORS middleware. Single-origin setups stay backward-compatible
 * (returns a string); multi-origin setups (e.g. marketing + admin)
 * return the array shape that `cors` understands.
 */
export function resolveCorsOrigin(
  env: NodeJS.ProcessEnv = process.env,
): string | string[] {
  const raw = env.FRONTEND_URL ?? 'http://localhost:3001';
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts : (parts[0] ?? raw);
}
