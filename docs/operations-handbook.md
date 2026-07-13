# Operations Handbook

The single "how does this actually run" reference: what exists, what each
piece needs to operate, and what's still a gap. It is the connective layer
over the 50+ feature-specific docs already in this folder — where a topic has
its own doc, this handbook summarizes and links rather than duplicates.

Every fact below was verified directly against the current codebase (not
assumed from naming conventions or typical SaaS setups). Where something
doesn't exist yet, that is stated explicitly rather than glossed over —
this doc is meant to be trusted operationally.

---

## 1. What this is

Karworks is a dual-sided AI video-interview platform: candidates practice and
get evaluated in AI-run interviews (voice, live-coding, typed AI-usage
scenarios, English proficiency); recruiters run hiring pipelines with the same
sessions as evidence. One Next.js app, one NestJS app, one Postgres database.
No microservices, no separate worker process — the two "background jobs" that
exist run as in-process cron/queue inside the Nest app itself (§4.4).

```
                     ┌─────────────────────┐
  Candidate/Recruiter│   frontend (Next 16)│
  browser  ─────────►│   :3001             │
                     └──────────┬──────────┘
                                │ fetch, same-origin CORS
                     ┌──────────▼──────────┐        ┌───────────────┐
                     │  backend (Nest 11)  │◄──────►│  Postgres 16  │
                     │  :3000              │        └───────────────┘
                     └───┬───┬───┬───┬─────┘        ┌───────────────┐
                         │   │   │   └──────────────►│  Redis 7      │
                         │   │   │    (optional:      │  (queue +    │
                         │   │   │     BullMQ queue,   │  socket fan- │
                         │   │   │     Socket.IO       │  out)        │
                         │   │   │     fan-out)        └───────────────┘
                         │   │   └────────────────────►Piston (code exec,
                         │   │                          self-hosted, no auth,
                         │   │                          never public)
                         │   └────────────────────────►ElevenLabs (voice),
                         │                              Clerk (auth),
                         │                              Resend/SMTP (email)
                         └────────────────────────────►Google Gemini
                                                        (ALL LLM work)
```

**Important correction to a common assumption**: the `openai` npm package is
a declared backend dependency and one Swagger doc-string still says
"...via OpenAI", but **no code anywhere imports or calls the OpenAI SDK**.
Every LLM call (CV analysis, interview evaluation, coding hints/review,
recruiter copilot, global report synthesis) goes through
`@google/generative-ai` (Gemini). Treat `OPENAI_API_KEY` as vestigial.

---

## 2. Environments — dev / test / prod

Full operating manual: [`docs/deployment.md`](deployment.md). Summary:

| | **dev** | **test** (staging) | **prod** |
|---|---|---|---|
| Runs as | native `npm run dev`, infra in Docker | full stack, registry images | full stack, registry images |
| Compose file | `deploy/docker-compose.dev.yml` | `deploy/docker-compose.deploy.yml` | same |
| Env source | `backend/.env`, `frontend/.env.local` | `deploy/env/test.env` (on host, gitignored) | `deploy/env/prod.env` (on host, gitignored) |
| Deploy trigger | — | automatic, every push to `main` | release tag `v*`, gated by a required-reviewer GitHub Environment approval |
| Swagger | on | on (`ENABLE_SWAGGER=true`) | off |

**Non-obvious design decision**: the backend image is built **once and
promoted** (environment-agnostic, all behavior from env vars) — the exact
digest verified on test is what prod runs. The frontend is **built per
environment** because Next.js inlines `NEXT_PUBLIC_*` values into the JS
bundle at build time; `deploy.yml` builds a separate `frontend:test` and
`frontend:vX.Y.Z-prod` image from each GitHub Environment's own variables.
Server-side secrets (`CLERK_SECRET_KEY`) are injected at runtime, never baked.

**One-time setup** (see deployment.md §"One-time setup" for the full list):
create GitHub Environments `test` and `production` (required reviewers on
`production`), set per-environment variables/secrets, and on each host:
install Docker, clone the repo, populate `deploy/env/{test,prod}.env` from
the `.example` template, put a TLS reverse proxy in front (apps bind to
`127.0.0.1` only), point DNS + the Clerk instance + webhook URLs
(`/webhooks/clerk`, `/webhooks/elevenlabs/conversation-completed`) at the
public origin.

**Deploy order**: build+push images → `prisma migrate deploy` (one-shot,
before the swap — migrations are additive by convention so old-code/new-schema
overlap is safe) → `docker compose up -d --remove-orphans` → assert
`GET /health/ready` returns 200, or the workflow fails loudly.

**Rollback**: images are immutable in GHCR — pin the previous tag in the
env file and re-run `pull`+`up -d` (skip the migrate step), or re-run
`deploy.yml` via `workflow_dispatch` from the old tag. Never roll back the
database itself without a restore plan.

**Backing services**: the deploy compose ships Postgres 16 + Redis 7 with
named volumes. For prod, prefer a **managed Postgres** (set `DATABASE_URL`
accordingly, run only `backend frontend` from compose) for automated
backups/PITR — the self-hosted container has none by default; if you stay
self-hosted, scripting `pg_dump` off the volume is on you (not automated
anywhere in this repo today).

---

## 3. Backend (NestJS 11 + Prisma + PostgreSQL)

### 3.1 Module map

26 modules under `backend/src`. Grouped by concern:

| Area | Modules |
|---|---|
| Interview core | `interviews`, `sequential-interview`, `coding-interview`, `daily-challenge`, `elevenlabs` |
| Candidate | `users`, `candidate-insights`, `candidate-job-posts` |
| Recruiter/hiring | `jobs`, `applications`, `ats`, `calendar`, `audit` |
| Platform ops | `admin`, `org`, `coupons`, `credits` |
| Reporting | `reports` (Global Report "career DNA" synthesis) |
| Infra/cross-cutting | `common` (guards, config, crypto, LLM input sanitizing, realtime adapter, PII redaction — not a Nest module, a shared kit), `prisma`, `storage`, `email`, `notifications`, `health`, `retention`, `webhooks` |

Full purpose-per-module table and the data-flow narrative:
[`docs/architecture.md`](architecture.md).

### 3.2 Data model

Single PostgreSQL datasource (`DATABASE_URL`), Prisma ORM, 60+ models / 42
enums in `backend/prisma/schema.prisma`. No other database, no read replicas,
no sharding. Notable model clusters: interview core (`Interview`,
`InterviewEvaluation`, `SequentialInterview`), the full versioned ATS-style
`applications` workflow engine (11 models), the enterprise B2B sales pipeline
(`EnterpriseAccount`/`Task`/`Approval`/`Activity`), and the credit/coupon
ledger (payments-on-hold — see §9.3).

Migrations live **only** under `backend/prisma/migrations/`. Ignore the
directory at repo-root `/prisma/migrations/20260520000000_.../` — it's an
empty leftover, not a second schema.

### 3.3 Testing

- 65 backend `*.spec.ts` suites + 1 e2e suite (`backend/test/app.e2e-spec.ts`),
  **609 tests, all currently green** (last verified in this session).
- Commands: `npm test` (all specs), `npm run test:cov` (coverage report),
  `npm run test:e2e` (separate Jest config, needs a live Postgres).
- **Gap**: no `coverageThreshold` is configured anywhere — `test:cov`
  reports numbers but nothing fails the build on a coverage drop, despite
  the project's own mandatory-testing standard implying an enforced bar.
  Decide a number and wire it into the Jest config in `package.json` and/or
  `ci.yml` if you want this actually enforced rather than aspirational.

### 3.4 Background work (the entire list — nothing else runs on a schedule)

Two real cron jobs (`@nestjs/schedule`, `ScheduleModule.forRoot()`):

1. **`RetentionService`** — `EVERY_DAY_AT_3AM`. Deletes completed interview
   flows past each org's configured `retentionDays`. Recruiter-tenant data
   only; candidate self-serve history is never touched. Capped at 5,000
   deletes/org/run, every batch audit-logged.
2. **`JobExpirationEmailService`** — `EVERY_DAY_AT_8AM`. Emails recruiters
   whose job postings expire within ±24h. Notification only — never
   mutates a row's status.

**Job expiration itself is lazy, not cron-driven**: an `ACTIVE` posting past
its `expiresAt` is never flipped to `CLOSED` by a background process — every
read path calls `isJobOpen()`/`isJobExpired()` (`backend/src/jobs/job-expiration.ts`)
at request time. This is intentional (see `docs/job-expiration.md`) but means
"closed" is a computed property, not a queryable status — filter accordingly
in any new reporting.

Two queues (no separate worker process — both run inside the same Nest
process as the API):
- **Evaluation queue** (`interviews/evaluation-queue.service.ts`) — BullMQ+Redis
  when `REDIS_URL` is set (durable, survives restarts, safe across multiple
  backend replicas); otherwise an **in-process FIFO array** that is lost on
  restart and gives no cross-replica coordination. This is exactly why
  `REDIS_URL` is a `[PROD-REQUIRED]` env var — running multi-instance
  without it will silently split/drop evaluation work.
- **Coding-problem generation queue** — always in-process only, no Redis
  backend exists for it. Low-stakes (regenerable AI content), so this is
  fine as-is.

### 3.5 Health checks

- `GET /health` — liveness, no dependency checks, unauthenticated.
- `GET /health/ready` — readiness: pings Postgres (`SELECT 1`) and, if
  `REDIS_URL` is set, Redis (`PING`); 503 on any failure. Unauthenticated,
  `@SkipThrottle()`. This is what both Docker `HEALTHCHECK`s and the deploy
  workflow's post-deploy verification hit.
- The frontend has **no dedicated health route** — its own Dockerfile
  `HEALTHCHECK` just fetches `/`.

---

## 4. Frontend (Next.js 16.2.3, App Router)

`frontend/AGENTS.md` carries a standing warning worth repeating here: **this
is Next.js 16, not the Next.js in most training data** — file conventions
changed (e.g. `middleware.ts` → `proxy.ts`, confirmed in this repo). Read
`node_modules/next/dist/docs/` before writing Next-specific code.

- **Routing**: `frontend/proxy.ts` wraps `clerkMiddleware()`, requiring auth
  on `/dashboard`, `/interview`, `/recruiter`, `/onboarding`, `/profile`,
  `/reports`, `/interviews`, `/jobs`, `/billing`, `/settings`,
  `/resume-analysis` (with an explicit public carve-out for
  `/interview/sequential/setup`).
- **Top-level route groups**: `(app)` = authenticated candidate shell
  (dashboard, applications, billing, growth, interviews, jobs, profile,
  reports, resume-analysis, settings, start); `admin` = platform-operator
  console; `recruiter` = company/recruiter dashboard; `interview` = the
  live room, coding round, results, sequential multi-stage flow; `legal`,
  `sign-in`/`sign-up`/`sso-callback`, `share/interview/[id]` (public),
  `landing-dossier` (an A/B landing-page experiment, not the live homepage).
- **Feature flags**: no third-party flag service — a tiny `envFlag()`
  helper in `lib/feature-flags.ts` backs plain boolean env vars. Currently
  one flag exists: `NEXT_PUBLIC_VISUAL_AFFECT_ENABLED` (must match the
  backend's `VISUAL_AFFECT_ENABLED` — mismatched values between the two
  sides will produce inconsistent behavior).
- **Build-time vs runtime env vars matters operationally**: every
  `NEXT_PUBLIC_*` value is baked into the JS bundle when `next build` runs —
  changing one requires a rebuild + redeploy of the frontend image, not just
  an env change on the host. This is the whole reason the deploy pipeline
  builds a separate frontend image per environment (§2).

---

## 5. Admin console & platform operations

Everything under `/admin/*`, backed by the `admin` module.

### 5.1 Auth model

Three guards stack on every admin route: `ClerkAuthGuard` → `PlatformAdminGuard`
→ (optionally) `AdminRolesGuard`. `PlatformAdminGuard` grants access via
either (a) a comma-separated **break-glass allowlist**, `ADMIN_USER_IDS`
(env), always resolved as `SUPER_ADMIN`, survives a wiped database; or
(b) a `PlatformAdmin` database row, matched by Clerk user id, or by verified
email for an invited-but-not-yet-logged-in-once admin (auto-linked on first
login). Suspended admin rows are rejected. Roles: `SUPER_ADMIN`, `SUPPORT`,
`OPERATIONS`, `SALES`. A guard refuses to demote/remove the last active
`SUPER_ADMIN` unless `ADMIN_USER_IDS` provides a fallback — **keep that env
var set in production** as the safety net against total admin lockout.

### 5.2 Bootstrapping the first admin (fresh deploy — do this first)

A brand-new deployment has zero admins and `/admin` 404s for everyone. Two
ways in, either works:

1. **Env break-glass**: set `ADMIN_USER_IDS=<your Clerk user id>` in the
   backend env and restart. Survives a wiped table; only changeable by
   editing the env var.
2. **Seed a DB row directly**: 
   `prisma.platformAdmin.create({ data: { email, clerkUserId, role: 'SUPER_ADMIN', status: 'ACTIVE' } })`.
   Takes effect on the next request, no restart, and from then on the
   roster is manageable by email invitation at `/admin/admins`.

Full detail: [`docs/platform-admin-foundation.md`](platform-admin-foundation.md).

### 5.3 What each admin surface actually does

| Surface | Capability | Who |
|---|---|---|
| `/admin/admins` | Invite/update-role/update-status/remove platform admins (Clerk-invitation-based) | SUPER_ADMIN writes |
| `/admin/users` | Search/detail candidates & recruiters, update product role, suspend/restore, manual credit adjustment | SUPER_ADMIN writes |
| `/admin/orgs` | Org detail (members, seats), update retention/visibility/export/scorecard/seat settings, suspend/reactivate an org | SUPER_ADMIN or OPERATIONS |
| `/admin/recruiters` | Cross-tenant recruiter search (read-only) | any admin |
| `/admin/candidates` (implicit, via admin-candidates) | Cross-tenant pipeline search/detail, override pipeline status/note | SUPER_ADMIN, OPERATIONS, SALES |
| `/admin/jobs` | Force-update a posting's status, or **admin-lock** it (a hard stop distinct from a recruiter closing/reopening their own posting — enforced in `isJobOpen()`) | SUPER_ADMIN or OPERATIONS |
| `/admin/enterprise` | Full B2B sales/onboarding pipeline: `LEAD→QUALIFIED→PROPOSAL→CONTRACTING→ONBOARDING→ACTIVE⇄PAUSED→CHURNED/CLOSED_LOST`, with a role-gated allowed-transition table, tasks, approvals, activity notes, org linking, "apply config" (pushes desired seat/retention/visibility settings onto the linked org) | role-gated per transition (SALES vs OPERATIONS ranges) |
| `/admin/system` | Evaluation-pipeline health: live queue depth/backend, counts by status, last 20 hard failures, one-click requeue | read: any admin; requeue: SUPER_ADMIN |
| `/admin/config` (Settings) | Runtime feature-flag panel over the `PlatformSetting` table (currently: `visualAffectEnabled`) — takes effect immediately, no redeploy | read: any admin; write: SUPER_ADMIN |
| `/admin/audit` | Cross-tenant paginated audit feed | any admin |
| `/admin/coupons` | Mint/list/update/deactivate coupon codes | gated by `ADMIN_USER_IDS` specifically (separate from the `PlatformAdmin` role system) |
| `/admin/moderation` | See §6 | see §6 |

Every mutation above writes an `AuditService.record()` row under the
synthetic tenant `'platform'` (§7).

---

## 6. Moderation — precise scope (read this before assuming more exists)

"Moderation" in this codebase is **one thing**: a soft flag/unflag boolean on
`Interview` rows (`AdminModerationService`, `/admin/moderation/interviews`).
`listFlagged()` returns currently-flagged interviews (capped at 100, newest
first) to any admin; `setFlag(interviewId, flagged, reason)` is SUPER_ADMIN-only
and never deletes data — it only marks a record for human review.

**There is no moderation queue/workflow beyond this boolean** — no
"under review → approved/rejected" state machine, no moderation of job
postings, user-submitted profile content, or messages. If the product needs
that later, it does not exist today and would be new work, not a
misconfigured existing feature.

Capabilities that get colloquially called "moderation" but are actually
separate account/entity-status controls:

| If you need to... | Use... |
|---|---|
| Hide a specific interview from normal views pending review | `/admin/moderation` flag |
| Stop a specific job posting from accepting new candidates | `/admin/jobs` admin-lock |
| Suspend a candidate/recruiter's account | `/admin/users` suspend |
| Suspend an entire organization | `/admin/orgs` suspend |
| Suspend a platform admin | `/admin/admins` update-status |

---

## 7. Audit logging

`AuditService.record()` (`backend/src/audit/audit.service.ts`) writes one
`AuditLog` row per call — actor (user or admin), action (dot-namespaced
string, e.g. `admin.job.status.update`), target type/id, optional JSON
metadata. Writes are **best-effort**: a logging failure is caught and warned,
never thrown, so it can't block the business operation it's attached to.

Two read surfaces: `recruiter/audit` (tenant-scoped, for recruiters) and
`admin/audit` (cross-tenant, platform view). Both support pagination,
action/actor/target/date-range/free-text filtering, and a CSV export capped
at 5,000 rows — the export call itself is recorded, so downloads are
traceable.

---

## 8. Monitoring & observability

**What exists today:**
- **Sentry**, both sides (`@sentry/nestjs`, `@sentry/nextjs`) — no-ops
  cleanly if `SENTRY_DSN`/`NEXT_PUBLIC_SENTRY_DSN` is unset. Frontend
  Session Replay is deliberately left at `0` (comment in the code: interview
  sessions are sensitive — don't record them). `sendDefaultPii: false` on
  the backend by design.
- **Structured logs**: NestJS's built-in `Logger` (55 backend files use it),
  to stdout only. No Winston/Pino, no log shipping/aggregation configured
  anywhere (no CloudWatch, ELK, Papertrail, etc.).
- **Health endpoints** (§3.5) are the only automated infra signal —
  currently checked only at deploy time (the post-deploy `curl`), not on an
  ongoing schedule.

**What does not exist** (call these gaps out explicitly rather than assume
they're handled elsewhere): no APM/tracing product, no product analytics
(no PostHog/Amplitude/GA/Mixpanel/Segment), no uptime monitor polling
`/health/ready` on an interval, no centralized log search. If you need any
of these before a real launch, they are net-new integrations, not
configuration to enable — decide based on team size/budget (a hosted log
drain + a simple external uptime pinger against `/health/ready` is the
cheapest path to close most of this gap).

---

## 9. Security & compliance

Full review: [`docs/security-review.md`](security-review.md). Highlights:

### 9.1 Verified solid
- No secrets git-tracked; prod boot-time validation
  (`common/config/production-env.ts`) refuses to start without
  `DATABASE_URL`, `CLERK_SECRET_KEY`, `FRONTEND_URL`, `REDIS_URL`,
  `GOOGLE_GEMINI_API_KEY`, `CLERK_WEBHOOK_SECRET`, `ATS_CREDENTIAL_KEY`,
  and at least one of `RESEND_API_KEY`/`SMTP_URL` — and rejects a
  localhost `FRONTEND_URL` in production.
- Global `ValidationPipe` (whitelist + forbidNonWhitelisted + transform) on
  every DTO.
- Clerk webhook: Svix signature verification over the raw body. ElevenLabs
  webhook: HMAC-SHA256 (`t=,v0=` scheme) with `timingSafeEqual` and a
  configurable replay window; dev test endpoint hard-404s in production.
- Recruiter tenant isolation: every query org-scoped; cross-tenant access is
  a 404, never a 403 (existence never leaks).
- ATS credentials encrypted at rest (AES-256-GCM, key derived from
  `ATS_CREDENTIAL_KEY`); calendar OAuth tokens use the same key.
- `EVAL_FAKE=1` (the deterministic E2E test bypass) explicitly refuses to
  boot in production.

### 9.2 Accepted / deferred (documented, not silently missing)
- CORS is a single origin (`FRONTEND_URL`, comma-separable) — becomes an
  allowlist requirement the moment you add a preview environment **or a
  mobile app origin** (see §11).
- Rate limiting is in-memory/per-replica — fine at one instance; needs a
  Redis-backed `ThrottlerStorage` before horizontal-scaling the backend
  (natural to pair with the BullMQ move already gated on `REDIS_URL`).
- A handful of transitive dependency vulnerabilities remain, tied to a
  future Next.js major-version bump — tracked, not urgent.

### 9.3 GDPR & data lifecycle
Candidates can self-serve `GET /users/me/export` (full data export) and
`DELETE /users/me` (soft-delete/anonymize — PII scrubbed in place, rows kept
for audit/analytics, idempotent). Recruiter-org data retention is enforced
by the nightly `RetentionService` cron per org's `retentionDays` (§3.4).
Payments are **intentionally on hold** — `CreditAccount`/`CreditTransaction`
have reserved Stripe fields but no processor is wired; there is no live
payment path anywhere to worry about from a PCI perspective yet.

---

## 10. External accounts & tools required to run this

A complete checklist — everything in this list is either required to boot in
production or materially changes behavior when absent.

| Service | Required? | What it's for | Fallback if unset |
|---|---|---|---|
| **Clerk** | Required | Auth (candidates, recruiters, admins), org/tenancy | none — app cannot function |
| **Google AI Studio (Gemini API key)** | Required | Every LLM call: CV analysis, interview evaluation, coding hints/review, recruiter copilot, global report | none — evaluations fail outright |
| **ElevenLabs** | Required for voice interviews | Conversational AI voice sessions, signed session URLs, transcripts | interview categories needing spoken assessment can't run |
| **Piston** (self-hosted, `docker-compose.yml` / a dedicated VM) | Required for live-coding | Sandboxed code execution | live-coding stage fails; has no auth, must never be exposed publicly |
| **Redis** | Prod-required | Durable multi-instance evaluation queue, Socket.IO cross-replica fan-out, readiness check | falls back to in-process (single-instance only, loses jobs on restart) — never acceptable for a real multi-replica prod |
| **PostgreSQL** | Required | The only datastore | none |
| **Resend or SMTP** | Prod-required (at least one) | Transactional email (invites, completion/expiration notices, ICS calendar invites) | logged no-op — emails silently don't send |
| **Sentry** | Optional | Error tracking both sides | no-ops cleanly |
| **Google/Microsoft OAuth apps** | Optional | Two-way recruiter calendar sync | falls back to ICS email invites |
| **Greenhouse API key** (per recruiter org) | Optional | The only live ATS integration | Lever/Ashby/Workable are `NOT_IMPLEMENTED` stubs today |
| **GHCR (GitHub Container Registry)** | Required for the documented deploy path | Image build/push/pull target for `deploy.yml` | none unless you replace the whole deploy pipeline |
| **A deploy host with Docker + compose** | Required for test/prod | Runs `deploy/docker-compose.deploy.yml` | none documented — no Vercel/Railway/Fly/K8s config exists in this repo |
| Cloudflare R2 / any S3-compatible store | **Not actually wired up** | See §13 — env vars exist in `.env.example` but are dead; only local-filesystem storage runs today | local disk (`STORAGE_LOCAL_ROOT`) — fine for one host, not for multi-instance or durable media |

---

## 11. iOS / mobile

**Current state: fully greenfield.** A repo-wide search confirms there is no
Capacitor, React Native, Expo, Xcode project, `.xcodeproj`/`.xcworkspace`,
`Podfile`, or APNs/push-notification infrastructure anywhere. The only
"iOS"/"React Native" references in the codebase are content strings — they
label an **interview specialization a candidate can be interviewed about**
(`Specialization.IOS_SWIFT`, `REACT_NATIVE` in the Prisma schema and
`frontend/lib/api.ts`'s label map) — unrelated to the platform's own client.

This is not a "finish what's started" task — it's a from-scratch decision.
Three real paths, in order of effort:

1. **Wrap the existing Next.js web app** (Capacitor, or a PWA/home-screen
   install) — lowest effort, reuses 100% of the current UI. Realistic given
   that the interview room already requires camera/mic permissions in a
   browser context and the live-coding room is a full code editor — both
   are easier to keep as web views than to rebuild natively. Main new work:
   handling mic/camera permission prompts inside a WebView, and (if using
   Capacitor) native push notifications wired to the *existing* in-app
   notification model (today's realtime layer is Socket.IO over the web —
   would need an APNs bridge, which doesn't exist).
2. **React Native app hitting the same NestJS API** — real native shell,
   moderate effort, but the ElevenLabs voice SDK and the coding-room editor
   would each need a React-Native-compatible replacement or an embedded
   WebView for just those two screens (there's no indication ElevenLabs's
   web SDK works unmodified in RN).
3. **Fully native Swift/SwiftUI app** — highest effort and highest quality
   ceiling; requires re-implementing the voice session UI (ElevenLabs has a
   Swift SDK, would need evaluation), the coding room (would almost
   certainly stay a WKWebView for the editor), and all of the recruiter
   admin/analytics surfaces if those are ever meant to be mobile.

**Backend implications regardless of path**: CORS today is a single
`FRONTEND_URL` origin (§9.2) — a native app calling the same API either
needs CORS opened for a custom scheme/no-origin requests (native apps
typically don't send a browser `Origin` header, so this is usually a
non-issue for a REST client, but confirm before assuming) or a dedicated
mobile API path. Clerk has native mobile SDKs (iOS/RN) that would replace
`@clerk/nextjs`'s web flow — this is a real integration, not a config change.
**Apple Developer Program membership, push certificates, and App Store
review/compliance (especially around AI-generated interview content and
audio/video recording consent) are all unaddressed and would need their own
plan** — nothing in this repo currently documents or anticipates them.

Recommendation if this is prioritized: start with option 1 (wrapped web app)
to validate mobile demand cheaply before committing to a native rewrite of
the voice + coding-room experiences, which are the two screens hardest to
port.

---

## 12. CI/CD

Exactly two workflow files exist, `.github/workflows/{ci.yml,deploy.yml}`.

**`ci.yml`** — every PR and push to `main`, three parallel jobs:
- `backend`: `npm ci` → `eslint` (no `--fix`) → `nest build` → `npm test -- --ci`.
- `frontend`: `npm ci` → `eslint` → the custom **JSX stray-space gate**
  (`node scripts/find-stray-space-nodes.js` — fails the build on `{" "}`
  nodes inside table structures or Slot/`asChild` parents, a class of bug
  that passes type-checking but crashes React at runtime) → `npm test -- --ci`
  → `next build`.
- `e2e` (opt-in via repo variable `RUN_E2E=true`): Postgres service
  container, Prisma migrate+seed, Playwright chromium, real
  frontend+backend happy-path test.

**`deploy.yml`** — see §2 for the full sequence. Push to `main` → test
(automatic); tag `v*` → prod (manual-approval gated); or manual
`workflow_dispatch`.

---

## 13. Known gaps and decisions needed

A consolidated punch-list — things that either block a clean multi-instance
production run, are configured inconsistently, or are silently dead. None of
these were changed as part of writing this document; they're flagged for a
deliberate decision.

| Gap | Why it matters | Suggested next step |
|---|---|---|
| No object storage (S3/R2/GCS) — only local-disk `LocalStorageProvider` runs | Files (résumés, etc.) live on one host's disk; won't survive a host replacement and can't be shared across multiple backend replicas | Either implement the R2 provider the dead env vars already anticipate, or explicitly decide single-host is fine for now |
| `R2_ACCOUNT_ID`/`R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY`/`R2_BUCKET_NAME` in `.env.example` but read nowhere in code | Misleads an operator into thinking object storage is already wired up | Remove from `.env.example` until the provider exists, or build the provider |
| `openai` SDK is a dependency but never imported; a Swagger doc-string still says "via OpenAI" | Confusing for anyone auditing "which AI provider does what" | Remove the unused dependency; fix the doc-string in `reports/reports.controller.ts` |
| `GEMINI_API_KEY` (separate from `GOOGLE_GEMINI_API_KEY`) and `NEXT_PUBLIC_API_URL` (separate from `NEXT_PUBLIC_BACKEND_URL`) are documented but unused duplicates | Two names for one concept invites someone to set the wrong one | Delete the unused var from both `.env.example` files |
| `NEXT_PUBLIC_AVATAR_DRIVER` is read in frontend code but absent from `frontend/.env.example` | A real, working env var isn't discoverable from the template | Add it to `.env.example` |
| No `coverageThreshold` in Jest config despite an internal ≥80%-coverage expectation | Coverage can silently regress; nothing enforces the bar | Pick a number, add `coverageThreshold` to `backend/package.json`'s jest block |
| No pinned Node version (`engines` field or `.nvmrc`) anywhere, though Docker/CI both use Node 22 | A local dev on a different Node major can hit build/runtime mismatches invisible in CI | Add `.nvmrc` (`22`) and an `engines.node` field to both `package.json`s |
| Rate limiting is per-replica in-memory | A second backend replica means each one has its own independent limit — effective cap is `N × configured limit` | Move to Redis-backed `ThrottlerStorage` before running >1 backend replica |
| CORS is a single hardcoded origin | Blocks adding a preview environment or (per §11) a native mobile client without a code change | Move to an explicit allowlist parsed from a comma-separated env var (partially there — `FRONTEND_URL` already supports comma-separation, confirm it's actually consumed as a list everywhere CORS is configured) |
| Self-hosted Postgres via compose has no backup automation | Data-loss risk if you don't use a managed Postgres in prod | Either use managed Postgres in prod (recommended, already noted in `docs/deployment.md`) or script `pg_dump` off the volume |
| Root-level `/prisma/migrations/20260520000000_.../` is an empty stray directory | Could mislead someone into thinking there's a second schema location | Delete it — the real schema/migrations are only under `backend/prisma/` |
| `frontend/.git` is a real nested git directory (not a submodule — root repo tracks `frontend/*` files directly) | Running git commands from inside `frontend/` operates on a different repo than expected | Remove the nested `.git` if it's leftover scaffolding, or document why it's intentional if it isn't |
| Backend Docker image is ~2.8 GB uncompressed (keeps the Prisma CLI + re-runs `prisma generate` in the runtime stage) | Slower pulls/deploys | Tracked as a known trade-off in `docs/deployment.md`, not currently a blocker |
| Payments (Stripe) intentionally paused — schema has reserved fields, no processor wired | Coupon/credit system works without payments; monetization requires this integration | Deliberate business decision, not a bug — revisit when there's a legal entity ready (per `docs/credits-and-coupons.md`) |
| Legal pages (`/legal/privacy`, `/terms`, `/ai-disclosure`) are explicitly flagged in the codebase as **templates pending counsel review** | Not launch-ready as legal text, only as UI scaffolding | Get actual legal review before treating these as compliant |
| Four "Done" `TODO.md` phases (Phase 7 "AI Analysis & Scorecard", the raw PCM16 audio pipeline) describe an earlier architecture superseded by ElevenLabs + Gemini | `TODO.md`'s "Up Next" section is partly stale — don't treat unchecked items there as current gaps without cross-checking against actual code | Real remaining tech debt is the "god-file decomposition" backlog (large `interviews.service.ts`, `jobs.service.ts`, `frontend/lib/api.ts`, a few large React pages) — see `TODO.md`'s own backlog section |
| iOS/mobile client | See §11 in full | Requires a scoping decision before any implementation work starts |

---

## 14. Environment variable reference

### 14.1 Backend (`backend/.env`)

| Var | Required in prod? | Purpose |
|---|---|---|
| `DATABASE_URL` | **Yes** | Postgres connection |
| `CLERK_SECRET_KEY` | **Yes** | Backend Clerk SDK |
| `CLERK_WEBHOOK_SECRET` | **Yes** | Verifies `/webhooks/clerk` (Svix) |
| `FRONTEND_URL` | **Yes** | CORS allowlist origin(s), comma-separated; rejected if localhost in prod |
| `GOOGLE_GEMINI_API_KEY` | **Yes** | All LLM calls |
| `REDIS_URL` | **Yes** | Durable eval queue + Socket.IO fan-out; silently degrades to single-instance-only if unset |
| `ATS_CREDENTIAL_KEY` | **Yes** | Encrypts ATS + calendar OAuth credentials at rest |
| `RESEND_API_KEY` / `SMTP_URL` | **Yes, at least one** | Transactional email |
| `ADMIN_USER_IDS` | No, but strongly recommended | Break-glass SUPER_ADMIN allowlist + coupon-minting gate; keep set as a lockout safety net |
| `PORT` | No (default 3000) | Backend listen port |
| `VISUAL_AFFECT_ENABLED` | No (default false) | Camera-derived delivery-feedback feature flag; must match frontend's `NEXT_PUBLIC_VISUAL_AFFECT_ENABLED` |
| `ELEVENLABS_API_KEY` | Needed for voice interviews | Signed session URLs, transcript fetch |
| `ELEVENLABS_WEBHOOK_SECRET` | Optional (polling fallback works without it) | Verifies `/webhooks/elevenlabs` |
| `ELEVENLABS_WEBHOOK_TOLERANCE_SECONDS` | No (default 1800) | Webhook replay window |
| `ELEVENLABS_TRANSCRIPT_POLL_INTERVAL_MS` / `_MAX_ATTEMPTS` | No (defaults 2000ms × 45) | Polling fallback tuning |
| `GEMINI_MODEL` | No (default `gemini-2.5-flash` per `.env.example`; code default is `gemini-flash-latest`) | Model override |
| `PISTON_BASE_URL` | Needed for live-coding | Code execution sandbox endpoint |
| `STORAGE_LOCAL_ROOT` / `STORAGE_PUBLIC_BASE_URL` | No (has defaults) | Local file storage (only provider that exists) |
| `SENTRY_DSN` / `SENTRY_ENVIRONMENT` / `SENTRY_TRACES_SAMPLE_RATE` | No | Error tracking; no-ops if DSN unset |
| `GOOGLE_OAUTH_CLIENT_ID/SECRET`, `MICROSOFT_OAUTH_CLIENT_ID/SECRET/TENANT`, `CALENDAR_OAUTH_REDIRECT_BASE`, `CALENDAR_STATE_SECRET`, `BACKEND_URL` | No | Calendar sync; ICS email fallback works without any of these |
| `ENABLE_SWAGGER` | No | Force Swagger on in production (off by default there) |
| `EVAL_FAKE` | Dev/CI only — **refuses to boot if set in production** | Deterministic evaluation bypass for E2E tests |
| ~~`OPENAI_API_KEY`~~, ~~`GEMINI_API_KEY`~~, ~~`ELEVENLABS_AGENT_ID`~~, ~~`R2_*`~~ | N/A | Documented in `.env.example` but **not read anywhere in `backend/src`** — see §13 |

### 14.2 Frontend (`frontend/.env.local`)

| Var | Baked at build time? | Purpose |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk client SDK |
| `CLERK_SECRET_KEY` | No (server-only, runtime) | Clerk server-side calls |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` / `SIGN_UP_URL` / `AFTER_SIGN_IN_URL` / `AFTER_SIGN_UP_URL` | Yes | Clerk redirect routing |
| `NEXT_PUBLIC_BACKEND_URL` | Yes | The actual API base URL the app calls (9 call sites) |
| `NEXT_PUBLIC_VISUAL_AFFECT_ENABLED` | Yes | Must match backend flag |
| `NEXT_PUBLIC_ELEVENLABS_AGENT_ID` | Yes | Voice agent id |
| `NEXT_PUBLIC_AVATAR_DRIVER` | Yes | Picks `"stylized"` vs `"streaming"` avatar renderer — **used in code, missing from `.env.example`** |
| `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_ENVIRONMENT` / `SENTRY_TRACES_SAMPLE_RATE` | Mixed | Server+edge / browser Sentry |
| `NEXT_PUBLIC_E2E` | Test only | Swaps in a deterministic voice-SDK stub |
| ~~`NEXT_PUBLIC_API_URL`~~ | N/A | Documented, baked into Docker builds and CI, but **no code reads it** — legacy duplicate of `NEXT_PUBLIC_BACKEND_URL` |

---

## 15. Where to go deeper

This handbook intentionally doesn't re-explain feature internals already
documented per-subsystem. By topic:

- **Architecture / data flow**: `architecture.md`
- **Auth & identity**: `auth-users-module.md`
- **Deployment (full detail)**: `deployment.md`
- **Security**: `security-review.md`, `production-hardening.md`
- **Admin console**: `platform-admin-foundation.md`, `admin-review-fixes.md`
- **Enterprise sales workflow**: `platform-enterprise-workflow.md`
- **Credits/coupons/payments**: `credits-and-coupons.md`
- **GDPR + ATS sync**: `gdpr-and-ats-sync.md`
- **Recruiter hiring pipeline**: `ats-application-workflow.md`,
  `recruiter-analytics.md`, `defensible-hiring-analytics.md`,
  `recruiter-collaboration-and-integrations.md`
- **Interview categories**: `interview-categories-ai-usage-and-english.md`,
  `jd-aware-interviews.md`, `coding-integrity-signals.md`,
  `interview-visual-affect-analysis.md`
- **Evaluation pipeline reliability**: `detached-evaluation.md`,
  `interview-reliability.md`
- **Notifications/realtime**: `notifications-module.md`,
  `realtime-notifications.md`
- **E2E testing**: `e2e-testing.md`
- **i18n**: `i18n-settings.md`
