# Production-Readiness Hardening Pass

Five fixes from a staff-level code review. None change product behavior; they
address scale, prod-readiness, data accuracy, deploy-time safety, and one
technical-debt slice. All additive.

---

## 1. Index on `Interview.candidateId` (scalability)

**Problem:** the candidate dashboard's "my interviews" query filters
`Interview` by `candidateId` (newest-first), but Postgres does **not**
auto-index a relation's scalar FK. The model's only index was
`@@index([clerkOrgId, jobId])`, so this — the most-run candidate query —
sequentially scanned a table that grows with every interview platform-wide.

**Fix:** `@@index([candidateId, createdAt])` on `Interview`
(migration `20260610120000_add_interview_candidate_index`). The composite also
serves the `ORDER BY createdAt DESC` the list uses.

> **Deploy note:** on a large existing table, apply the index out-of-band as
> `CREATE INDEX CONCURRENTLY` (which can't run inside Prisma's transactional
> migration) to avoid a write lock. The migration SQL carries this note.

---

## 2. Health / readiness probes (prod-readiness)

**Problem:** the only route was `getHello()`. Load balancers / k8s need a
liveness probe (restart decisions) and a readiness probe that checks backing
services (traffic-routing decisions) so a replica with a dead DB pool isn't
sent requests.

**Fix:** a dependency-free `HealthModule` (`src/health/`):

| Route | Purpose | Behavior |
| --- | --- | --- |
| `GET /health` | Liveness | `200 { status: 'ok', uptimeSeconds }` whenever the event loop responds. |
| `GET /health/ready` | Readiness | Pings Postgres (`SELECT 1`) and — only when `REDIS_URL` is set — Redis (`PING`). `200` with per-check results, or `503` (`ServiceUnavailableException`) carrying the same report when any check fails. |

`HealthService` owns a dedicated lazy `ioredis` client (so a probe never
contends with the BullMQ connections) and quits it on `onModuleDestroy`. The
controller is unauthenticated by design (probes carry no credentials) and uses
`@SkipThrottle()` so a tight probe interval is never rate-limited. Redis is
optional — the evaluation queue falls back to in-process when unset — so it's
only probed when configured.

---

## 3. Credit `spend()` ledger accuracy (data integrity)

**Problem:** `spend()` used an atomic conditional decrement
(`updateMany where balance >= amount`) — so the **balance** could never go
negative or oversell — but then read the row back in a **separate** statement
to populate the ledger's `balanceAfter`. With no caller transaction, a
concurrent spend landing between the decrement and the read could record a
stale `balanceAfter`. (Balance integrity was never at risk; only the audit
column's accuracy.)

**Fix:** the decrement + read-back + ledger write now run inside a
transaction. The logic moved to a private `spendWithin(tx, …)`; `spend()` uses
the caller's `tx` when supplied, otherwise opens its own
`this.prisma.$transaction(...)`. Within the transaction the matched row stays
locked, so the read-back reflects exactly this spend. `grant()` was already
correct (its `update` returns the post-increment balance atomically).

---

## 4. `ATS_CREDENTIAL_KEY` required at prod boot (deploy safety)

**Problem:** the ATS credential cipher (AES-256-GCM) resolves its key lazily,
so a prod deploy could boot without `ATS_CREDENTIAL_KEY`; an operator could
then store ATS credentials in the UI and only hit the failure at first sync.
(It fails safe — throws rather than storing plaintext — but late.)

**Fix:** added `ATS_CREDENTIAL_KEY` to `REQUIRED_PROD_ENV` in
`production-env.ts`, so `assertProductionEnv` refuses to boot without it (same
treatment as `CLERK_WEBHOOK_SECRET`). ATS ships as a product feature; a deploy
that never uses it can set any strong random value. Covered by a new
`production-env.spec` case.

---

## 5. God-file decomposition — first slice (technical debt)

`interviews.service.ts` is ~2,000 LOC. As the first, lowest-risk slice, the
`EVAL_FAKE` end-to-end test fixtures (`fakeConversationSummary`,
`fakeEvaluatorResult`) — test scaffolding that was living in the production
service — moved to `interviews/eval-fake.fixtures.ts`. The fixtures import
`EvaluatorResult` / `ConversationSummary` as **type-only** imports, so there's
no runtime import cycle; `fakeEvaluatorResult` now takes the skill rubric as a
parameter to stay decoupled from the service's lookup. Behavior is unchanged
(the `EVAL_FAKE=1` path still produces the same deterministic scorecard).

The remaining splits (`frontend/lib/api.ts`, further `interviews.service.ts`
seams, `jobs.service.ts`, large React pages) are tracked as an incremental
backlog in `TODO.md` — each is mechanical and behavior-preserving and should
land one per PR.

---

## Verification

Backend: build clean, **55 suites / 519 tests**, 0 lint errors. New/updated
specs: `health.service.spec.ts`, `production-env.spec.ts`. No frontend changes.
The new migration needs `prisma migrate deploy` on each environment's database.
