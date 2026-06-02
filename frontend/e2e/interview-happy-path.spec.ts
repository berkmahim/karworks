import { test, expect } from "@playwright/test";
import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";

/**
 * Interview happy path (real backend + DB, mocked voice + deterministic eval).
 *
 * Flow: sign in (Clerk test user) → configure a standalone Technical interview
 * → enter the room → Start → the stubbed voice SDK connects, exchanges a
 * scripted transcript → End → the EVAL_FAKE evaluator persists a deterministic
 * scorecard → the results page renders it.
 *
 * NOTE: a couple of setup-page selectors (the category card, the generate/start
 * labels) may need light tuning on the very first run against the live UI —
 * they're marked below. The room controls use stable `data-testid`s.
 */
test.describe("interview happy path", () => {
  test.skip(
    !process.env.E2E_CLERK_USER_EMAIL || !process.env.E2E_CLERK_USER_PASSWORD,
    "Set E2E_CLERK_USER_EMAIL / E2E_CLERK_USER_PASSWORD (a seeded Clerk test user) to run the E2E.",
  );

  test("signs in, runs a mocked interview, and sees the scorecard", async ({
    page,
  }) => {
    await setupClerkTestingToken({ page });

    // Load the app so Clerk is initialised, then sign in programmatically.
    await page.goto("/");
    await clerk.signIn({
      page,
      signInParams: {
        strategy: "password",
        identifier: process.env.E2E_CLERK_USER_EMAIL!,
        password: process.env.E2E_CLERK_USER_PASSWORD!,
      },
    });

    // ── Configure + create a standalone Technical interview ──────────────
    await page.goto("/interview/new");
    // TODO(first-run): confirm the Technical category card's accessible name.
    await page
      .getByRole("button", { name: /technical/i })
      .first()
      .click();
    await page.getByRole("button", { name: /generate plan/i }).click();
    // The generated plan preview exposes a Start control that routes to the room.
    await page.getByRole("button", { name: /start interview/i }).click();

    // ── In the room: Start → (15s countdown) → fake connect → End ────────
    await expect(page).toHaveURL(/\/interview\/[^/]+$/);
    await page.getByTestId("start-interview").click();
    // End appears once the (stubbed) session is active, after the countdown.
    await page.getByTestId("end-interview").click({ timeout: 40_000 });

    // ── Deterministic evaluation → results scorecard ─────────────────────
    await expect(page).toHaveURL(/\/interview\/[^/]+\/results/, {
      timeout: 90_000,
    });
    // The deterministic fixture renders an overall score out of 100.
    await expect(page.getByText(/\/\s*100/).first()).toBeVisible({
      timeout: 90_000,
    });
  });
});
