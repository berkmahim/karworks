import * as Sentry from "@sentry/nextjs";

/**
 * Server + edge Sentry init via Next's native instrumentation hook.
 *
 * Deliberately NOT using `withSentryConfig` (the webpack build plugin) — its
 * Next 16 / Turbopack support is unsettled, and we don't want to risk the
 * build. We lose build-time source-map upload (server stack traces will be
 * compiled, not original-source), but we still capture errors. Wire the build
 * plugin later once Sentry confirms Next 16 support.
 *
 * No-op without `SENTRY_DSN`, so dev / CI / preview run clean.
 */
export async function register() {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;

  const common = {
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.1"),
  };

  if (process.env.NEXT_RUNTIME === "nodejs") {
    Sentry.init(common);
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    Sentry.init(common);
  }
}

// Captures errors thrown in server components / route handlers. Safe no-op
// when Sentry was never initialized (no DSN).
export const onRequestError = Sentry.captureRequestError;
