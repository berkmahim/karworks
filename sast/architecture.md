# Architecture: Karworks (AI Video Interview Platform)

> Phase-1 reconnaissance for a SAST assessment. Reconnaissance only — no
> specific vulnerabilities are asserted here; that is the job of the per-class
> detection passes. Facts below were verified directly against the source tree.

## Technology Stack

| Category | Details |
|---|---|
| Languages | TypeScript (strict) across both apps |
| Backend framework | NestJS 11 (Controller–Service–Repository, decorator-driven, global `ValidationPipe` with `whitelist` + `forbidNonWhitelisted` + `transform`) |
| Frontend framework | Next.js 16.2.3 (App Router, React 19). Note: middleware is `frontend/proxy.ts` (Next 16 renamed `middleware.ts`) |
| ORM / DB | Prisma 5.22 → single PostgreSQL 16 datasource (`DATABASE_URL`). No second datastore |
| Cache/queue | Redis 7 (optional at runtime): BullMQ evaluation queue + Socket.IO Redis adapter; in-process fallback when `REDIS_URL` unset |
| Auth | Clerk (managed). Backend verifies JWTs via `@clerk/backend` `verifyToken`; frontend uses `@clerk/nextjs`. Org/tenant context read from JWT claims (`org_id`, `org_role`) |
| AI / LLM | Google Gemini (`@google/generative-ai`) — ALL LLM work. (`openai` is a declared dep but never imported.) ElevenLabs Conversational AI for voice sessions |
| Code execution | Piston (`ghcr.io/engineer-man/piston`) sandbox over HTTP (`PISTON_BASE_URL`), nsjail-isolated, unauthenticated by design, localhost/VM-only |
| Email | Resend or SMTP (`nodemailer`); logged no-op fallback |
| File storage | `IStorageProvider` abstraction — only `LocalStorageProvider` (local disk) exists; served via `GET /files/:name`. R2 env vars exist but no provider is wired |
| Infra | Multi-stage Docker (`node:22-slim`), `deploy/docker-compose.deploy.yml`, GHCR images, GitHub Actions CI/deploy. `helmet` on the API |
| Error tracking | Sentry both sides (`@sentry/nestjs`, `@sentry/nextjs`), no-op without DSN |

## Architecture Overview

Two-tier monolith: one Next.js frontend (`:3001`) calling one NestJS REST API
(`:3000`) over `fetch`, backed by one Postgres DB and optional Redis. No
microservices. The two "background jobs" (retention sweep, job-expiration
email digest) and both queues (evaluation, coding-problem generation) run
**in-process inside the Nest app**, not as separate workers.

Three principal actor classes, each with its own guard stack:

- **Candidate** (`UserRole.CANDIDATE`) — self-practice interviews, CV upload,
  results, growth, credits. Endpoints scope to `req.auth.sub`.
- **Recruiter** (`UserRole.RECRUITER` + active Clerk org) — job postings,
  hiring pipeline, candidate scorecards, templates, ATS/calendar. Endpoints
  org-scoped by `clerkOrgId` from the JWT.
- **Platform admin** (`PlatformAdmin` table row or `ADMIN_USER_IDS` env
  break-glass; roles `SUPER_ADMIN`/`OPERATIONS`/`SALES`/`SUPPORT`) — the
  `/admin/*` operator console.

Backend modules (26): `interviews`, `sequential-interview`, `coding-interview`,
`daily-challenge`, `elevenlabs`, `users`, `candidate-insights`,
`candidate-job-posts`, `jobs`, `applications`, `ats`, `calendar`, `audit`,
`admin`, `org`, `coupons`, `credits`, `reports`, `notifications`, `email`,
`health`, `retention`, `storage`, `webhooks`, plus `common` (guards, crypto,
LLM input sanitizing, PII redaction, realtime adapter) and `prisma`.

## Data Flow

**Auth**: browser holds a Clerk session → sends `Authorization: Bearer <JWT>`
→ `ClerkAuthGuard` calls `verifyToken` → `req.auth = { sub, org_id, org_role }`.
Role/tenant come from the verified token, not persisted server-side (except an
`OrgMember` read-model snapshot fed by Clerk webhooks).

**Candidate interview**: create `Interview` (candidateId = `req.auth.sub`) →
voice session via ElevenLabs signed URL (backend proxies, key never sent to
browser) OR typed AI-usage / English-MCQ submission OR live-coding (Piston) →
`POST /interviews/:id/evaluate` enqueues a detached evaluation → worker fetches
transcript + calls Gemini → persists `InterviewEvaluation` scorecard.

**Recruiter pipeline**: recruiter (org-scoped) creates `JobPosting` → candidate
enters via public magic-link / private invitation → `SequentialInterview`
flow → per-stage scorecards → analytics/copilot/exports, all org-filtered.

**Untrusted inputs that reach an LLM**: CV text, interview transcripts, typed
AI-usage prompts, pasted job-post text. A prompt-injection fence + a PII
redactor (`common/llm`, `common/redaction`) wrap these before Gemini.

**Untrusted inputs that reach a sandbox**: candidate-submitted source code →
Piston `/api/v2/execute` (base URL from env, not user-controlled).

## Entry Points

Controllers live at `backend/src/*/*.controller.ts`. Guard abbreviations:
`Clerk` = `ClerkAuthGuard`, `Rec` = `RecruiterGuard` (RECRUITER + active org),
`OrgAdmin` = `OrgAdminGuard`, `PAdmin` = `PlatformAdminGuard`,
`Roles` = `AdminRolesGuard`.

| Entry Point (representative) | Type | Auth | Notes |
|---|---|---|---|
| `GET /health`, `/health/ready` | HTTP | **None** (by design) | liveness/readiness; `@SkipThrottle()` |
| `POST /webhooks/clerk` | HTTP | **Signature** (Svix, raw body) | user lifecycle sync |
| `POST /webhooks/elevenlabs/conversation-completed` | HTTP | **Signature** (HMAC-SHA256, `timingSafeEqual`, replay window) | triggers evaluation |
| `GET /public/jobs`, `/public/jobs/:id` | HTTP | **None** | public job directory + filters/search; excludes `adminLocked` |
| `GET /public/interviews/:id` | HTTP | **None** (throttled 30/min) | strict whitelist DTO |
| `GET /files/:name` | HTTP | depends on provider | local file serving; path-traversal guard in `LocalStorageProvider` |
| `GET /elevenlabs/token?agentId=` | HTTP | Clerk | returns signed WS URL |
| `POST /users/resume` | HTTP (multipart) | Clerk | PDF-only, 10 MB cap, `pdf-parse` |
| `GET /users/:id`, `PATCH /users/:id/role` | HTTP | Clerk (+ `id===sub`) | previously IDOR-fixed to enforce self |
| `GET/PATCH /users/me/*`, `/credits/*`, `/notifications/*`, `/interviews/*` | HTTP | Clerk (candidate, self-scoped) | |
| `DELETE /users/me`, `GET /users/me/export` | HTTP | Clerk | GDPR anonymize / export |
| `POST /coupons/redeem` | HTTP | Clerk (throttled) | atomic raw-SQL claim + `@@unique` |
| `/recruiter/**` (jobs, candidates, analytics, templates, ats, calendar, audit, schedules, applications) | HTTP | Clerk + Rec (+ OrgAdmin on candidate-data writes) | org-scoped; cross-tenant → 404 |
| `/admin/**` (users, orgs, jobs, candidates, recruiters, enterprise, system, settings, audit, moderation, admins) | HTTP | Clerk + PAdmin (+ Roles on writes) | |
| `/admin/coupons` | HTTP | `ADMIN_USER_IDS` gate | coupon mint/manage |
| Socket.IO `/realtime`, `/interview-stream` | WS | `WsAuthGuard` (Clerk handshake) | user/org rooms |
| `@Cron` retention 3AM, job-expiration email 8AM | scheduled | n/a | in-process |

## Trust Boundaries

1. **Browser → API**: every mutating/reading route (except the handful of
   public ones above) passes `ClerkAuthGuard`; `:id` params use `ParseUUIDPipe`;
   DTOs are whitelisted. Primary boundary for IDOR / missing-auth / injection.
2. **Tenant → tenant (recruiter orgs)**: enforced in the service layer by
   `clerkOrgId` filters; cross-tenant access returns 404, never 403. Primary
   boundary for horizontal (IDOR) and vertical (function-level auth) checks.
3. **Candidate → candidate**: self-scoping by `req.auth.sub`. IDOR boundary.
4. **API → Postgres**: Prisma parameterizes; the only raw SQL is in
   `coupons.service.ts` (atomic claim) and `health.service.ts` (`SELECT 1`).
5. **API → external services** (SSRF surface): Gemini, ElevenLabs, Piston,
   Greenhouse ATS, Google/Microsoft calendar, Resend/SMTP. Base URLs are env-
   or provider-fixed; check whether any outbound target is user-influenced.
6. **API → sandbox**: candidate code → Piston. Intentional code execution,
   isolated; boundary is "must never be publicly reachable + no injection into
   how it's invoked."
7. **Untrusted text → LLM**: CV/transcript/prompt/job-post text → Gemini,
   behind an injection fence + PII redactor.
8. **Webhooks (external → API)**: Clerk (Svix) and ElevenLabs (HMAC) — both
   signature-verified over the raw body.
9. **Server → client**: React auto-escapes; watch `dangerouslySetInnerHTML`,
   OG-image/PDF generation, and the public `/share` + `/public` surfaces.

## Sensitive Data Inventory

| Data Type | Where Stored | How Accessed | Protection |
|---|---|---|---|
| CV text (PII) | `User.cvText`, `CvAnalysis` | candidate self, evaluation pipeline | self-scoped; PII redactor before LLM |
| Interview transcripts | `Interview.transcript` | candidate self, recruiter (org-scoped), admin | org/self scoping; retention cron |
| Evaluations / scorecards | `InterviewEvaluation`, `Scorecard` | self, recruiter, admin | org/self scoping |
| ATS API tokens | `AtsIntegration.encryptedCredentials` | recruiter, ATS sync | **AES-256-GCM** (`ATS_CREDENTIAL_KEY`); never returned (`hasCredentials` only) |
| Calendar OAuth tokens | `CalendarConnection` | recruiter, calendar sync | encrypted with same key |
| Credits / coupons | `CreditAccount`, `CreditTransaction`, `Coupon` | candidate/admin | atomic ledger; `@@unique[coupon,user]`; payments on hold |
| Auth identities | Clerk (external) + `User`, `OrgMember`, `PlatformAdmin` | guards | Clerk-managed; JWT-verified |
| Audit log | `AuditLog` | recruiter (tenant), admin (cross-tenant) | best-effort writes; CSV export capped + itself audited |
| Secrets/config | env vars only | `process.env` | gitignored `.env`; prod boot-time validation; Swagger gated off in prod |

## Notes for the Detection Passes (where the real risk concentrates)

- **IDOR / missing-auth**: the dominant surface. Multi-tenant recruiter data +
  candidate self-data + admin roles. Verify every `:id`/org-scoped read AND
  write actually filters by `clerkOrgId` / `req.auth.sub`, that cross-tenant is
  404, and that guard *names* actually enforce what they imply (trace the chain).
- **Business logic**: credits `spend`/`grant` atomicity, coupon double-redeem,
  seat limits, job-expiration/`adminLocked` gating, GDPR anonymize idempotency,
  sequential-pipeline stage progression, enterprise status-transition table.
- **SQLi**: focus `coupons.service.ts` raw SQL — confirm parameterization.
- **RCE**: no `child_process`/`eval`/`new Function` in app code; surface is
  Piston (verify invocation isn't injectable and it can't be publicly exposed).
- **SSRF**: outbound targets above — confirm none is user-supplied (watch
  webhooks, ATS base URLs, calendar redirect/state, any URL-in-body).
- **Path traversal / file upload**: `LocalStorageProvider` guard + `GET /files/:name`;
  résumé upload (`pdf-parse`) and application-assignment submissions.
- **XSS**: `dangerouslySetInnerHTML`, OG image + `@react-pdf/renderer`, public
  `/share` and `/public/jobs` rendering of user/recruiter text.
- **JWT**: Clerk-managed — check for any manual `jwt.verify`/alg handling and
  the webhook signature schemes.
- **SSTI**: email-template `render()` does `{{token}}` substitution — confirm
  it is plain string replace, not a real template engine.
- **XXE**: no app-level XML parser found (JSON API) — expect N/A; confirm ICS
  is generation-only and `pdf-parse` isn't fed attacker XML.
- **GraphQL**: none in the codebase — expect N/A.
- **Hardcoded secrets**: `.env` gitignored; scan tracked files + history-safe
  patterns for any leaked key.
