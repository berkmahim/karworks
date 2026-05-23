import * as Sentry from "@sentry/nextjs";

/**
 * Browser Sentry init via Next's native client-instrumentation hook.
 *
 * Uses the PUBLIC DSN (inlined into the client bundle). No-op without
 * `NEXT_PUBLIC_SENTRY_DSN`, so dev / CI run clean. Session Replay is left off
 * by default — interview sessions are sensitive; enable deliberately if ever
 * wanted, with masking.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();

if (dsn) {
  Sentry.init({
    dsn,
    environment:
      process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    tracesSampleRate: Number(
      process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? "0.1",
    ),
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
  });
}

// Lets Sentry tie client-side errors to App Router navigations. Safe no-op
// when Sentry was never initialized.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
