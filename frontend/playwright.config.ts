import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright config for the interview happy-path E2E.
 *
 * Runs the REAL Next frontend + REAL Nest backend + REAL Postgres. The only
 * fakes are the browser voice SDK (via `NEXT_PUBLIC_E2E=1`, which swaps
 * `useInterviewConversation` for a deterministic stub) and the LLM evaluator
 * (via `EVAL_FAKE=1` on the backend). See docs/e2e-testing.md.
 *
 * Required env (a real Clerk *test* instance + a *test* Postgres):
 *   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY  (test keys)
 *   E2E_CLERK_USER_EMAIL, E2E_CLERK_USER_PASSWORD        (seeded test user)
 *   DATABASE_URL                                          (test database)
 *   + the backend's usual required env (REDIS optional, etc.)
 */
const FRONTEND_PORT = Number(process.env.E2E_FRONTEND_PORT ?? 3001);
const BACKEND_PORT = Number(process.env.E2E_BACKEND_PORT ?? 3000);
const BASE_URL = process.env.E2E_BASE_URL ?? `http://localhost:${FRONTEND_PORT}`;
const BACKEND_URL = `http://localhost:${BACKEND_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    video: "retain-on-failure",
    permissions: ["microphone"],
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // Real backend with the deterministic evaluator. Inherits DATABASE_URL,
      // CLERK_* and friends from the shell; the DB must already be migrated +
      // seeded (the CI job / docs do this before invoking Playwright).
      command: "npm --prefix ../backend run start:dev",
      url: `${BACKEND_URL}/api/docs`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      stdout: "pipe",
      env: { EVAL_FAKE: "1", PORT: String(BACKEND_PORT) },
    },
    {
      // Real frontend in dev mode so the NEXT_PUBLIC_E2E build-time flag is
      // applied without a separate production build step. The `dev` script
      // already binds port 3001 (= E2E_FRONTEND_PORT default).
      command: "npm run dev",
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      stdout: "pipe",
      env: {
        NEXT_PUBLIC_E2E: "1",
        NEXT_PUBLIC_BACKEND_URL: BACKEND_URL,
      },
    },
  ],
});
