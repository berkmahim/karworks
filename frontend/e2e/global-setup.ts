import { clerkSetup } from "@clerk/testing/playwright";

/**
 * Playwright global setup. Fetches a Clerk Testing Token for the configured
 * *test* instance so `setupClerkTestingToken({ page })` in specs can bypass
 * bot protection and sign in programmatically.
 *
 * Reads CLERK_SECRET_KEY / NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY from env. The
 * test database is migrated + seeded separately (CI job / docs) so this stays
 * a pure auth-bootstrap step.
 */
export default async function globalSetup(): Promise<void> {
  await clerkSetup();
}
