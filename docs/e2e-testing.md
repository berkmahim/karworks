# E2E Testing — Interview Happy Path

A Playwright suite that runs the **real** Next.js frontend, **real** NestJS backend, and **real** Postgres. The only fakes are the browser voice SDK and the LLM evaluator, so routing, auth, the database, and evaluation persistence all run for real.

## What's mocked (and how)

| Piece | Mechanism | Why |
|---|---|---|
| ElevenLabs voice SDK | `NEXT_PUBLIC_E2E=1` swaps `useInterviewConversation` → `useFakeConversation` (a deterministic connect → scripted transcript → disconnect stub). Production imports the real `@elevenlabs/react` hook untouched. | No real WebSocket/mic/voice in CI. |
| LLM evaluator (Gemini) | `EVAL_FAKE=1` on the backend returns a fixed scorecard **and** skips the ElevenLabs transcript fetch (`fakeConversationSummary`). | Deterministic, no external API. |
| Auth | `@clerk/testing` testing token + programmatic sign-in of a seeded Clerk **test** user. | Bypass bot protection; no UI password typing. |

Everything else — interview creation, the evaluation queue, status transitions, persistence, the results page — is the real code path.

## Files

- `frontend/playwright.config.ts` — two `webServer`s (backend `start:dev` with `EVAL_FAKE=1`; frontend `dev` with `NEXT_PUBLIC_E2E=1`), `globalSetup`, `chromium` project, mic permission granted.
- `frontend/e2e/global-setup.ts` — `clerkSetup()` (fetches the Clerk testing token).
- `frontend/e2e/interview-happy-path.spec.ts` — the test (skips itself if the Clerk test-user env is absent).
- `frontend/components/interview/use-fake-conversation.ts` / `use-interview-conversation.ts` — the voice-SDK seam.
- `backend/prisma/e2e-seed.ts` — upserts the Clerk test user as a CANDIDATE with a basic profile.
- Room controls carry stable `data-testid`s: `start-interview`, `end-interview`.

## Required env (test instances only)

| Var | Where | Notes |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | both | Clerk **test** instance keys. |
| `E2E_CLERK_USER_ID`, `E2E_CLERK_USER_EMAIL`, `E2E_CLERK_USER_PASSWORD` | both | A seeded Clerk test user. ID feeds the DB seed; email/password drive sign-in. |
| `DATABASE_URL` | backend | A **test** Postgres (never a real DB — the seed writes to it). |
| `EVAL_FAKE=1`, `NEXT_PUBLIC_E2E=1` | set by the config/CI | Deterministic mode. |

## Run locally

```bash
# 1. Install the Playwright browser (deps are already in package.json)
cd frontend
npx playwright install --with-deps chromium

# 2. Migrate + seed the TEST database
cd ../backend
DATABASE_URL=<test-db> E2E_CLERK_USER_ID=user_... E2E_CLERK_USER_EMAIL=... \
  npx prisma migrate deploy && npx ts-node prisma/e2e-seed.ts

# 3. Run (Playwright boots both servers via webServer)
cd ../frontend
npm run test:e2e          # or: npm run test:e2e:ui
```

If a non-`EVAL_FAKE` backend is already running on port 3000, Playwright reuses it locally and the eval will hit real services — stop it first, or set `E2E_BACKEND_PORT`.

## CI

A gated `e2e` job in `.github/workflows/ci.yml`:
- runs only when repo **variable** `RUN_E2E=true` (so default CI / forks without secrets stay green),
- spins up a Postgres service container, migrates + seeds, installs the chromium browser, and runs `npm run test:e2e`,
- reads Clerk test keys + the test-user creds from repo **secrets** (`E2E_CLERK_*`),
- uploads the Playwright report on failure.

To enable: set the `RUN_E2E` variable and the `E2E_CLERK_PUBLISHABLE_KEY` / `E2E_CLERK_SECRET_KEY` / `E2E_CLERK_USER_ID` / `E2E_CLERK_USER_EMAIL` / `E2E_CLERK_USER_PASSWORD` secrets.

## First-run note

A couple of setup-page selectors in the spec (the Technical category card, the generate/start labels) are marked `TODO(first-run)` — they may need light tuning the first time the suite runs against the live UI. The room controls use stable `data-testid`s and shouldn't need changes.

The deterministic evaluator hook is gated by `EVAL_FAKE=1` and must **never** be enabled in production.
