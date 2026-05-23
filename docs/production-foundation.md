# Production Foundation — CI, Lint, Observability

The operational baseline that protects the codebase and makes failures visible.

## CI (`.github/workflows/ci.yml`)

Runs on every push to `main` and every PR; two parallel jobs:

- **backend** — `npm ci` (runs `prisma generate` via `postinstall`) → `eslint "src/**/*.ts"` → `nest build` → `jest --ci`.
- **frontend** — `npm ci` → `eslint .` → `jest --ci` → `next build`.

Notes:
- Lint runs **without** `--fix` (the `lint` npm script auto-fixes; CI only checks). eslint exits non-zero on **errors**; warnings don't fail the build.
- The frontend job sets **placeholder** Clerk keys + backend URL as build-time env — `<ClerkProvider>` needs a syntactically valid publishable key to render during static generation; no network calls happen at build. Real keys live in the deploy environment, never in CI.
- Node 22, npm cache keyed per lockfile, superseded runs auto-cancelled.

## Lint baseline

Both projects are now at **0 eslint errors**. What was done:
- Backend: ran the auto-fixer over `src/` (cleared ~150 pre-existing `prettier` violations) and hand-fixed the non-auto-fixable rules (unused vars, redundant unions → `string & {}`, intentional control-char regexes disabled with a reason, `require-await`/`only-throw-error`).
- Frontend: disabled `react/no-unescaped-entities` (noise in copy) and downgraded `react-hooks/set-state-in-effect` to `warn` (it false-positives on the idiomatic `useEffect(() => setMounted(true), [])` SSR mount guard).
- Spec files: typed mocks via `jest-mock-extended`; the residual jest-matcher `any` is `warn`-level (see the eslint config rationale).

Remaining items are **warnings only** (jest-matcher `any`, a couple of mount-guard effects) — intentionally not errors.

## Sentry (error tracking)

Off by default — every init is guarded by a DSN env var, so dev / CI / preview run clean. Set the DSN(s) in the deploy environment to turn it on.

**Backend** (`@sentry/nestjs`):
- `src/instrument.ts` calls `Sentry.init` only when `SENTRY_DSN` is set; imported first in `main.ts` (before Nest/HTTP load).
- `SentryModule.forRoot()` + a global `SentryGlobalFilter` (reports unhandled exceptions, then delegates to Nest's default handling — HTTP responses unchanged).
- The detached-evaluation worker explicitly `captureException`s terminal failures (they're caught + recorded on the row, never rethrown, so the global filter wouldn't otherwise see them).

**Frontend** (`@sentry/nextjs`):
- `instrumentation.ts` (server/edge `register()` + `onRequestError`) and `instrumentation-client.ts` (browser), both DSN-guarded.
- Deliberately **not** using `withSentryConfig` (the webpack build plugin) — its Next 16 / Turbopack support is unsettled and we won't risk the build. Trade-off: no build-time source-map upload (stack traces are compiled, not original-source). Wire the plugin once Sentry confirms Next 16 support.

### Env vars
| Var | Where | Purpose |
|-----|-------|---------|
| `SENTRY_DSN` | backend + frontend (server) | enable server-side capture |
| `NEXT_PUBLIC_SENTRY_DSN` | frontend | enable browser capture |
| `SENTRY_ENVIRONMENT` | both | tag events (defaults to `NODE_ENV`) |
| `SENTRY_TRACES_SAMPLE_RATE` | both | perf tracing sample rate (default 0.1) |

## Still open (next on the production path)
- Security & config review (secrets, CORS, Clerk org/membership webhook).
- BullMQ swap for the eval queue before running >1 backend replica.
- Run migrations against a staging DB before prod.
- Source-map upload for Sentry (backend + frontend) once tooling is wired.
