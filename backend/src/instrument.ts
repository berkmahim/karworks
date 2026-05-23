import * as Sentry from '@sentry/nestjs';

/**
 * Sentry initialization. This file MUST be imported before anything else in
 * `main.ts` so Sentry can patch Node internals (http, etc.) before they're
 * used.
 *
 * No-op when `SENTRY_DSN` is unset — so local dev, tests, and CI run without
 * Sentry and without noise. Set `SENTRY_DSN` (and optionally
 * `SENTRY_ENVIRONMENT` / `SENTRY_TRACES_SAMPLE_RATE`) in the deployment
 * environment to turn it on.
 */
const dsn = process.env.SENTRY_DSN?.trim();

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    // Default to light tracing; tune via env in prod.
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? '0.1'),
    // Don't send PII (IPs, headers) by default — interview data is sensitive.
    sendDefaultPii: false,
  });
}
