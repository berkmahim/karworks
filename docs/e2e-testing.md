# E2E Testing Plan

The intended E2E suite is a Playwright interview happy path that runs the real Next.js frontend, real NestJS backend, and a real Postgres database. The only mocked pieces are the browser voice SDK and the LLM evaluator, so the route, auth, database, and evaluation persistence paths stay realistic.

## Current Status

The backend deterministic hook is implemented:

- Set `EVAL_FAKE=1` on the backend.
- Evaluation returns a stable scorecard without calling Gemini.
- This keeps local and CI E2E runs deterministic.

Playwright package installation was blocked in this environment by registry/network access, so the runnable Playwright config/spec was not added to avoid committing a package-lock mismatch. Install the missing dev dependencies first, then add the suite.

```bash
cd frontend
npm install -D @playwright/test @clerk/testing
npx playwright install --with-deps chromium
```

## Target Happy Path

1. Start Postgres and apply Prisma migrations.
2. Start the Nest backend with:
   - `EVAL_FAKE=1`
   - test Clerk keys
   - test database URL
3. Start the Next frontend with:
   - `NEXT_PUBLIC_BACKEND_URL=http://localhost:3000`
   - test Clerk publishable key
4. Sign in through Clerk test helpers.
5. Create/start an interview.
6. Stub only the ElevenLabs browser SDK so the room can connect, produce a small transcript, and end.
7. End the interview.
8. Assert the deterministic `/interview/:id/results` scorecard renders.

## Suggested Files After Dependencies Are Installed

- `frontend/playwright.config.ts`
- `frontend/e2e/interview-happy-path.spec.ts`
- GitHub Actions `e2e` job with a Postgres service container

## CI Notes

Use a separate E2E job instead of folding this into the existing frontend unit-test job. The E2E job should run after backend/frontend build jobs pass and should own its database lifecycle.

The deterministic evaluator hook is intentionally gated by `EVAL_FAKE=1`; never enable it in production.
