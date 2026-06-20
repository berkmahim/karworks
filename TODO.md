# Project TODO — AI Video Interview Platform

## ⚠️ Dependency Constraints

- **Prisma pinned to `^5.22.0`** — Prisma 7 emits ESM-only TypeScript output (`import.meta.url`)
  which is incompatible with NestJS's CommonJS compilation target. Do not upgrade until NestJS
  ships native ESM support or Prisma restores a dual CJS/ESM output format.

## ✅ Done

- [x] ATS-style application workflow foundation — added immutable job workflow versions, materialized application stages, duplicate-active-application prevention, recruiter-created/referral/imported application sources, candidate withdrawal, assignment/deadline/submission/review history, reviewer-specific review enforcement, candidate profile snapshots, product `ApplicationActivity` timelines separate from `AuditLog`, idempotency keys, auth-gated assignment file URLs, recruiter job-form workflow configuration, candidate application submission UI, recruiter status/note/assignment/deadline/review UI, backend DTO/controller/service coverage, migration `20260618120000_add_application_workflow`, and `docs/ats-application-workflow.md`.

- [x] Platform admin, operations, and Enterprise workflow overhaul — platform admins are now email-invited by `SUPER_ADMIN` from `/admin/admins` with nullable Clerk linkage on first verified login, independent from product `User` rows; roles now include `SALES` and `OPERATIONS`, statuses include `INVITED`/`ACTIVE`/`SUSPENDED`, and platform-admin audit writes carry `actorAdminId`/`actorEmail`. Coupon management is platform-admin-only under `/admin/coupons` with SUPER_ADMIN create/update/deactivate/reactivate. Added product user suspension, org suspension/settings enforcement, admin candidate/recruiter/job/org operations, job admin-lock gates, and an Enterprise workflow (`EnterpriseAccount`, tasks, approvals, activity timeline, org linking, apply-config) with `/admin/enterprise` UI. Docs updated in `docs/platform-admin-foundation.md`, `docs/credits-and-coupons.md`, and `docs/platform-enterprise-workflow.md`. Verified backend build + 63 suites / 590 tests, frontend build + 152 tests, lint (warnings only), and stray-space scanner 0.

- [x] English spoken assessment + recruiter typed-content authoring gap closure — English Proficiency now runs as spoken live assessment first, then MCQ, then combined detached evaluation; `/evaluate` stores the spoken `conversationId` without queueing until MCQ evidence exists, and MCQ fetch/submit requires the spoken step. Added org-scoped recruiter CRUD for authored `AiUsageScenario` and `EnglishMcqQuestion` rows under `/recruiter/assessment-content/*`, validation/audit coverage, an Assessments tab on `/recruiter/templates`, and documentation in `docs/interview-categories-ai-usage-and-english.md`.

- [x] AI Usage + English Proficiency interview categories — added `AI_USAGE` and `ENGLISH_PROFICIENCY` as first-class interview categories with additive schema/migration, curated typed content tables, typed submission storage, shared detached-evaluation support via transcript-shaped evidence, English CEFR-style `proficiencyLevel`, standalone candidate workspaces, sequential-pipeline routing/stage slots, recruiter job/template stage selectors, dashboard resume links, result-page evidence sections, focused helper tests, and `docs/interview-categories-ai-usage-and-english.md`.

- [x] Dark-mode refresh flash fixed — added a pre-paint root theme bootstrap that reads the existing `localStorage.theme` value before the body renders, mirrors theme changes into a `karworks_theme` cookie for server-side class selection, and documented the storage/cookie contract in `docs/theme-prepaint-bootstrap.md`.

- [x] Start Interview category cleanup — removed the visible legacy architecture option from `/start` and `/interview/new`, replaced that slot with a Full Pipeline entry that routes to `/interview/sequential/new`, removed the category from recruiter question-template/profile preference options, and renamed remaining legacy labels/examples to Architecture so the old phrase no longer appears in application source.

- [x] Candidate job metadata and flexible search — added recruiter-authored location, work mode (`REMOTE`/`HYBRID`/`ON_SITE`), and skills to `JobPosting` with migration `20260614143000_add_job_location_work_mode`; exposed the fields on recruiter create/edit, recruiter job lists/details, candidate public job cards, private invitations, and shared-link setup; expanded `GET /public/jobs` with location/work-mode filters and tokenized multi-field search across title, company, location, description, skills, technical hints, and role type; documented the behavior in `docs/public-private-jobs.md`.

- [x] Public/private job postings + candidate job browser — added `JobVisibility`, `JobInvitation`, migration `20260614130000_add_public_private_jobs`, public job directory API, private invitation allowlist/inbox APIs, private-job start enforcement in the sequential pipeline, recruiter visibility/invitation UI, protected candidate `/jobs` browser, sidebar/i18n entries, and `docs/public-private-jobs.md`.

- [x] Dashboard monochrome accent system — moved the app/dashboard accent away from green by changing the centralized theme tokens in `frontend/app/globals.css` to a black-and-white preset, added semantic `success`/`warning`/`danger` color tokens, preserved the previous green direction behind `data-accent="green"`, and migrated dashboard/data-display green usages to token utilities (`text-success`, `bg-success/10`, `var(--chart-1)`) instead of hardcoded emerald classes. Documented in `docs/app-accent-token-system.md` and updated README design guidance.

- [x] Extend the editorial design language to the legal + auth pages — applied the landing's editorial language (bone paper `#F4F1E8`, ink `#1A1714`, terracotta `#BE4A24`, Instrument Serif display, Geist Mono labels, hairline rules) to all five public pages. Extracted the display serif into a shared `lib/fonts.ts` (declared once, `next/font`-deduped) and refactored the landing to use it. **Legal** (`/legal/*`): rewrote `app/legal/layout.tsx` so its article selectors restyle the plain semantic HTML of privacy/terms/ai-disclosure at once — serif title + ruled serif `h2` section breaks, terracotta list markers/links, mono masthead + colophon (page content files untouched). **Auth**: converted `sign-in` and `sign-up` from the dark-zinc/emerald split to a light editorial two-column (editorial copy + ruled proof points on paper, form in a bordered `#FBFAF4` card); rewrote `password-sign-in-form.tsx` to the light palette (also clearing the reformatter's stray `{" "}` nodes) and re-themed the Clerk `<SignUp>` appearance (variables + ~25 element classes) to paper/ink/terracotta. Verified with real Playwright screenshots of `/sign-in`, `/sign-up`, `/legal/privacy` — no console/page errors; build + 146 tests + lint (0 errors) + stray-space scanner (0) all pass.

- [x] Redesign the marketing landing page (editorial "type specimen" direction) — replaced the AI-slop landing (gradient blobs, glass cards, fake dashboard mockup, sparkle/brain icons, audience toggle) with a self-contained editorial design that deliberately diverges from the app UI: warm bone paper (`#F4F1E8`) + ink (`#1A1714`) + a single terracotta accent (`#BE4A24`), a high-contrast display serif (Instrument Serif via `next/font`, loaded only on this route) against Geist grotesk body + Geist Mono labels, hairline rules, a numbered three-part narrative (candidates → recruiters → defensibility), a hand-built scorecard _specimen_ (ruled rows + transcript waveform, not a screenshot), a CSS marquee disciplines ticker, a ruled stats band, and an editorial colophon footer (keeps the legal links + sign-in/up CTAs). Now a pure server component (dropped `use client`, the audience-toggle state, and the theme toggle — fixed light palette, theme-independent); motion is CSS-only (`animate-fade-in`/`slide-up` + a `kw-marquee` keyframe). `app/page.tsx` loads the serif and passes its font var down. Verified with real Playwright screenshots at 1440px and 390px — renders clean with no console/page errors; build + 146 tests + lint (0 errors) + stray-space scanner (0) all pass.
- [x] Close the stray-space scanner gap (table hydration crash regressed on `/admin/audit`) — the scanner only flagged `{" "}` expression nodes, but JSX _also_ preserves same-line whitespace **text** between elements (`</TableHead> <TableHead>` → a `" "` text node child of `<tr>` → React hydration error), which a reformatter reintroduced and CI's gate missed. Fixed `frontend/scripts/find-stray-space-nodes.js`: new `isPreservedWhitespaceText` (whitespace-only JsxText with no newline) detection inside table-structural parents (`table-text` kind), with `--fix` deleting them via the node's full span. The upgraded scanner found **10 occurrences across 6 files** (`/admin/audit`, `/admin/orgs`, `/admin/orgs/[id]`, admin-coupons-panel, admin-roster, talent-comparison) — the same latent crash sitting in five other tables — and `--fix` removed them all. Scanner now 0, frontend build + 146 tests + lint clean. The gate exits non-zero, so CI now catches both classes. (Root cause is still an external reformatter reintroducing these — a pre-commit hook running the scanner `--fix` is the durable fix.)
- [x] Defensible-hiring analytics (P2) — org-scoped recruiter analytics proving decisions track the interview evidence (turns the EU AI Act / NYC LL144 burden into a feature). New pure, fully-unit-tested stats module `backend/src/jobs/hiring-defensibility.ts` (kept out of the jobs.service god-file): buckets candidates by decision (advanced = ADVANCED+HIRED, rejected, pending = NEW+SHORTLISTED), computes per-group score stats, **separation** = median(advanced) − median(rejected) with a strong/moderate/weak/inverted/insufficient label, **evidence coverage** (share of decisions backed by a score), and **inversions** (rejected-high / advanced-low decisions that contradict the scores and need a documented rationale). `JobsService.getHiringDefensibility(orgId, jobId?)` reuses the leaderboard's `shapeCandidateRows` so scores match the candidates page, then re-attaches identity to each inversion; exposed at `GET /recruiter/analytics/hiring-defensibility` (Clerk+Recruiter guarded, org-scoped). Frontend `/recruiter/analytics` page + `HiringDefensibilityView` (separation headline, coverage, per-decision score tiles, inversions-to-document table, native per-job `<select>` filter), new `nav.analytics` item (EN/TR parity). 7-case pure spec; backend **58 suites / 540 tests**, frontend build + 146 tests + stray-space scanner 0 + lint clean. Documented in `docs/defensible-hiring-analytics.md`.
- [x] Launch-line batch: deployment pipeline (dev/test/prod) + legal/AI pages + security fixes + admin ops — (1) **Deployment pipeline**: multi-stage Dockerfiles for backend (node:22-slim, Prisma re-generate in runner, non-root, /health HEALTHCHECK — image verified building) and frontend (`output: "standalone"` enabled, per-env `NEXT_PUBLIC_*` build args since they're bundle-inlined — verified building); `deploy/docker-compose.dev.yml` (infra-only dev: postgres/redis + opt-in piston profile), parameterized `deploy/docker-compose.deploy.yml` for test+prod with healthchecked services and one gitignored env file per environment (`deploy/env/{test,prod}.env.example`); `.github/workflows/deploy.yml` — backend image built once and promoted (`:main`/`:vX.Y.Z`), frontend rebuilt per environment from GitHub Environment vars, main→test automatic, tag `v*`→prod behind the `production` environment's required-reviewer gate, migrations (`prisma migrate deploy`) run as a one-shot before container swap, post-deploy `GET /health/ready` assertion, optional SSH host deploy (enabled via `DEPLOY_VIA_SSH=true` + secrets). Operating manual in `docs/deployment.md`. (2) **Security fixes**: ElevenLabs webhook now verifies the real `t=<ts>,v0=<hex>` HMAC scheme over the RAW body with a configurable replay window (`ELEVENLABS_WEBHOOK_TOLERANCE_SECONDS`, default 30 min) — previously a custom re-serialised HMAC with no replay protection that real deliveries would fail; dev test endpoint signs the same scheme; new controller spec (9 tests). `EVAL_FAKE=1` now refuses production boot (`production-env.ts` + spec). (3) **Legal/AI compliance pages** (`/legal/privacy`, `/legal/terms`, `/legal/ai-disclosure`): accurate to actual data flows (sub-processor list, default-off camera signals, GDPR self-service) with explicit no-automated-rejection/human-review positioning for EU AI Act / NYC LL144 contexts; linked from the landing footer and the sign-up consent line; **flagged as templates pending counsel + legal entity**. (4) **Admin ops**: new `GET /admin/system` (BullMQ/in-process queue depth via new `EvaluationQueueService.stats()`, interview counts by evaluation state, 20 most recent FAILED evaluations) + SUPER_ADMIN `POST /admin/system/evaluations/:id/requeue` (delegates to `enqueueEvaluation` on the candidate's behalf, audited) with `/admin/system` UI; moderation queue UI at `/admin/moderation` over new `GET /admin/moderation/interviews` (flag/unflag with reason); both in the admin nav. (5) **P1 hygiene**: stray-space scanner is now a CI gate (exits non-zero; wired into ci.yml), `next-themes` removed (replaced earlier by the custom provider), ATS Greenhouse score-note confirmed already implemented. Stripe deliberately paused (no legal entity yet). Backend **57 suites / 533 tests**, frontend **146 tests**, 0 lint errors both sides, both Docker images build.
- [x] Fix runtime crashes from the Swiss-redesign reformat — the redesign's reformatter injected ~6,000 `{" "}` JSX space nodes across the frontend; 341 of them sat in positions that pass build/typecheck/lint but break React at runtime: a space node inside `SelectContent`'s `<SelectPrimitive.Portal>` threw `React.Children.only expected to receive a single React element child` (crashed `/recruiter/candidates`, `/recruiter/templates`, and every select-bearing page — confirmed against `.next/dev/logs/next-development.log`), one inside a `<Button asChild>` on `/admin/users`, and 300 whitespace text nodes directly inside `<table>/<thead>/<tbody>/<tr>` (React 19 hydration errors) across admin/recruiter/interviews/reports tables. Built an AST scanner (`frontend/scripts/find-stray-space-nodes.js`, kept as a regression guard — flags space nodes in table-structural parents and `asChild`/Slot parents, `--fix` deletes them) and stripped all structural space nodes from `components/ui/*` (dialog/select/dropdown/tooltip/table/data-display/evidence-layout — they also created phantom grid/flex items). Benign prose-spacing `{" "}` left untouched. Scanner reports 0; build ✓, 146 tests ✓, lint ✓; dev server recompiled clean with no new errors.
- [x] System-wide Swiss design language rollout — expanded the Swiss/evidence redesign from selected screens into the shared UI layer and application shells. Buttons, cards, forms, selects, dialogs, dropdowns, tooltips, badges, tables, data panels, app sidebars, headers, footers, admin shell, social scorecard image, and live-avatar treatment now use small radii, hairline borders, neutral surfaces, structural spacing, and flat evidence-oriented icons. Removed the remaining banned visual patterns from active app/component code (`rounded-2xl`/oversized panels, heavy shadows, blur/glass shells, gradient-backed cards, purple/violet brand accents, sparkle/lightning/rocket decoration, and hype copy). Documented the rollout in `docs/swiss-interface-redesign.md`; frontend build passes.
- [x] Auth UX + admin bootstrap fixes — (1) **Signed-in users are now redirected away from the marketing/auth surfaces**: `app/page.tsx` became a server gate (`auth()` → signed-in users go to `/auth/redirect`, which routes RECRUITER → `/recruiter`, CANDIDATE → `/dashboard`, role-less → `/onboarding`); the landing UI moved unchanged to `components/landing/landing-content.tsx` (client). The same guard was added to `/sign-in` and `/sign-up`, which previously errored when an active Clerk session tried to authenticate again. (2) **Admin bootstrap**: the `PlatformAdmin` table started empty with `ADMIN_USER_IDS` unset, so nobody could reach `/admin`; seeded the first SUPER_ADMIN (user-confirmed account) and documented bootstrap in `docs/platform-admin-foundation.md` ("Bootstrapping the first admin"). (3) `/health` confirmed working on the backend origin (`:3000`) — no code change. Frontend build ✓, 146 tests ✓, lint ✓.
- [x] Swiss interface redesign pass — added reusable evidence-layout primitives (`EvidenceKpiStrip`, `SupportModeBanner`, `HairlinePanel`, `RubricMatrix`) and applied them to the live interview room, recruiter job evidence hub, recruiter candidate scorecard, admin user list/detail, and recruiter pipeline table surfaces. The new pattern uses editorial typography, hairline grids, explicit human-in-the-loop copy, raw waveform treatment, and rubric/evidence matrices instead of generic card stacks, gradients, heavy shadows, or fake metrics. Documented in `docs/swiss-interface-redesign.md`; frontend build and focused lint pass.
- [x] Landing dossier experiment — added a separate `/landing-dossier` comparison homepage without touching the current `/` index. The new page uses an editorial evidence-dossier concept with transcript trace, rubric rows, code execution output, human-review boundary, preparation roadmap, current-homepage comparison link, and dark/light toggle. Documented in `docs/landing-dossier-experiment.md`; frontend build and focused lint pass.
- [x] Credit wallet FK crash fixed — `CreditsService.getOrCreateAccount()` now verifies the platform `User` row before creating `CreditAccount`, returning a controlled 404 for auth-only/admin users instead of surfacing Prisma `P2003 CreditAccount_userId_fkey` errors when a shared credit balance fetch runs during `/admin` navigation. Added focused unit coverage and updated `docs/credits-and-coupons.md`.
- [x] Production-readiness hardening pass (from staff-level code review) — five fixes. (1) **`Interview.candidateId` index**: added `@@index([candidateId, createdAt])` (migration `20260610120000_add_interview_candidate_index`) — the candidate "my interviews" query was seq-scanning a table that grows platform-wide (Postgres doesn't auto-index relation FK scalars). (2) **Health/readiness probes**: new dependency-free `HealthModule` — `GET /health` (liveness) + `GET /health/ready` (readiness pings Postgres via `SELECT 1` and Redis via `PING` when `REDIS_URL` is set, 503 on failure), unauthenticated + `@SkipThrottle()` for infra probes. (3) **Credit `spend()` ledger accuracy**: the conditional decrement + read-back + ledger write now run inside a transaction (`spendWithin`) when the caller passes no `tx`, so a concurrent spend can't make the recorded `balanceAfter` stale (balance integrity was always safe via the atomic `updateMany`). (4) **`ATS_CREDENTIAL_KEY` required at prod boot** (added to `REQUIRED_PROD_ENV`) so ATS encryption misconfig surfaces at deploy, not at first sync. (5) **God-file first slice**: extracted the `EVAL_FAKE` E2E fixtures (`fakeConversationSummary`/`fakeEvaluatorResult`) out of the 2048-line `interviews.service.ts` into `interviews/eval-fake.fixtures.ts` (type-only imports → no runtime cycle), removing test scaffolding from the production service. New `health.service.spec.ts` + `production-env` coverage; backend **55 suites / 519 tests**, 0 lint errors, build clean. Documented in `docs/production-hardening.md`.
- [x] Platform admin review-fix hardening pass — closed six issues from the admin-panel code review. (1) **Last-super-admin / self-lockout protection**: `removeAdmin`/`updateAdmin` now refuse to delete or demote the final `SUPER_ADMIN` unless another DB super-admin remains or `ADMIN_USER_IDS` is set (`assertNotLastSuperAdmin` → `BadRequestException`). (2) **Env-bootstrap admin visibility**: `listAdmins()` surfaces `ADMIN_USER_IDS` break-glass admins as synthetic read-only `source:'env'` rows (roster shows an "env" badge + disables actions on them), and `createAdmin` rejects collisions with env ids. (3) **Un-deaded `PlatformSetting`**: new `PlatformSettingsService` (DB-override-over-env-default registry) + `GET /admin/settings` (any admin) / `PUT /admin/settings/:key` (SUPER_ADMIN, audited) now drive the visual-affect feature flag at runtime, replacing the static `feature-flags.ts` read in `interviews.service`/`visual-signals.service` (paired with the other agent's `/admin/config` UI). (4) **`Interview.flagged` now has a writer**: new `AdminModerationService` + `PATCH /admin/moderation/interviews/:id/flag` (SUPER_ADMIN, audited `admin.moderation.flag`/`unflag`) soft-flag/unflag interviews — the writer the overview "flagged interviews" KPI reads. (5) Removed the dead env-only `common/guards/admin.guard.ts` (+spec). (6) Added `@Throttle` to the roster controller and `@MinLength(6)/@MaxLength(120)` validation on `clerkUserId`. New `platform-settings.service.spec.ts` + `admin-moderation.service.spec.ts`; backend **54 suites / 513 tests**, frontend **146 tests**, 0 lint errors, both sides build clean. Documented in `docs/admin-review-fixes.md`.
- [x] Platform admin core management — extended the `/admin` console beyond bootstrap access into real operator workflows. Backend now exposes platform-scoped user search/detail, SUPER_ADMIN-only user role updates, manual credit adjustments through the existing ledger, organization/member/settings snapshots, platform-wide audit search, runtime settings control, and coupon management UI/API coverage; all routes stay behind `ClerkAuthGuard + PlatformAdminGuard` with `AdminRolesGuard` on privileged writes. Frontend adds `/admin/users`, `/admin/users/[id]`, `/admin/orgs`, `/admin/orgs/[id]`, `/admin/audit`, `/admin/config`, and `/admin/coupons` under the dedicated admin shell, plus typed API clients and focused tests. Documentation updated in `docs/platform-admin-foundation.md`; backend build/admin tests/full tests pass, frontend build/API tests/full tests pass, lint exits with warnings only from existing non-admin spec/UI debt.
- [x] Platform admin foundation — added additive `PlatformAdminRole`, `PlatformAdmin`, `PlatformSetting`, and interview moderation flag schema with migration `20260609100000_add_platform_admin_foundation`; introduced database-backed + `ADMIN_USER_IDS` break-glass admin resolution, `PlatformAdminGuard`, `@AdminRoles()` and `AdminRolesGuard`; exposed `/admin/me`, `/admin/overview`, and `/admin/admins` roster CRUD with audit logging and SUPER_ADMIN-only writes; re-gated `/admin/coupons` through the new platform-admin role system; added a dedicated English-only `/admin` frontend shell, overview page, and admin roster management UI; documented in `docs/platform-admin-foundation.md`.
- [x] Credit system + secure coupon redemption (Stripe-ready, payments on hold) — a real credit wallet that meters AI/compute actions, plus a hardened coupon system to grant credits. Backend: additive `CreditAccount` (cached balance + reserved `stripeCustomerId`), append-only `CreditTransaction` ledger (with unique `idempotencyKey`), `Coupon` + `CouponRedemption` (`@@unique[coupon,user]`) and the `CreditTxnReason` enum (migration `20260604215608_add_credits_and_coupons`, which also reconciled pre-existing schema↔migration drift). `CreditsService` does atomic, race-safe `spend` (conditional decrement → 402 `InsufficientCreditsException`, never negative) / `grant`, both composable into the caller's `$transaction` so a charge and the work it pays for commit/roll-back together; lazy account creation grants 50 signup credits. Charges (billed once per interview/feature): single interview start — technical/HR/behavioural/live-coding — **1** (recruiter flows free), sequential pipeline **3** (self-serve only), CV analysis **1**, recruiter copilot **1** (recruiter's balance, generation-only); coding runs are free (live-coding billed at start). `CouponsService.redeem` is one transaction: atomic raw-SQL claim (column-vs-column cap), per-user-unique redemption, then grant — defended by hard rate-limiting, generic enumeration-resistant errors, high-entropy generated codes, and audit logging; admin minting gated by an `ADMIN_USER_IDS` `AdminGuard`. `/credits/*` (self) + `/coupons/redeem` (throttled) + `/admin/coupons` controllers, all DTO/Swagger; credits/coupons added to the GDPR export. Frontend: `CreditsProvider`/header chip (both shells), a shared `CreditsPanel` (balance + redeem + ledger + disabled Stripe CTA) on `/billing` and recruiter settings, an out-of-credits prompt, typed clients, and EN/TR `credits.*` keys (19/19 parity). `grant()` + the unique idempotency key are the drop-in seam for a future Stripe webhook. docs/credits-and-coupons.md added. Backend **49 suites / 482 tests**, frontend **132 tests**, 0 lint errors; migration applied to the dev DB.
- [x] Candidate/recruiter product hardening pass — added `/candidate-insights/learning-loop`, a deterministic next-practice-loop read model that combines progress trend, skill gaps, weak-skill drills, weekly roadmap, and repeat-interview recommendation; surfaced it on `/growth` with EN/TR copy. Job Post Interview Builder responses now include computed `fitSummary` and `interviewFocusAreas`, and the page displays them as job-fit report context before starting a tailored interview. Recruiter candidates now open with a workflow summary strip for review-ready, in-progress, high-score-new, and comparison-ready pipeline counts. Docs updated in `docs/candidate-insights-module.md`, `docs/candidate-job-post-interview-builder.md`, and `docs/recruiter-panel.md`.
- [x] Onboarding spotlight tour (recruiter + candidate, EN/TR) — a role-aware interactive tour (driver.js) that highlights real UI ("this is Start Interview…") so new users learn what they can do and where. Auto-runs once for first-time users, replayable from a compass "Take a tour" button in the top header, and remembers seen/dismissed **cross-device**. Backend: additive `User.onboarding Json?` (migration `20260601100000_add_user_onboarding`), `UsersService.get/updateOnboarding`, and self-scoped `GET`/`PATCH /users/me/onboarding` (`ClerkAuthGuard`, no `:id` surface) with DTO/Swagger + service & controller specs. Frontend: `OnboardingProvider`/`useOnboardingTour` (dynamic `import("driver.js")`, never SSRs; auto-run gated on server-fetched state; persists completed-on-finish / dismissed-on-close), pure `lib/onboarding-steps.ts`, anchored on the persistent sidebar nav (`data-tour` ids) + header org-switcher, mounted in both shells, themed to app tokens in `globals.css`, typed `fetchOnboarding`/`updateOnboarding` clients (+4 tests), and 30 EN + 30 TR `onboarding.*` keys (full parity). docs/onboarding-tour.md added. Backend 462 tests, frontend 80 api tests green; both build + lint clean.
- [x] Playwright interview happy-path E2E — runs the real Next frontend + real Nest backend + real Postgres, mocking only the voice SDK and the LLM evaluator. Added a frontend voice-SDK seam (`use-interview-conversation.ts` selects a deterministic `use-fake-conversation.ts` when `NEXT_PUBLIC_E2E=1`; production imports the real `@elevenlabs/react` hook untouched), `data-testid`s on the room Start/End controls, `playwright.config.ts` (two webServers + Clerk `globalSetup`), `e2e/interview-happy-path.spec.ts` (Clerk test-user sign-in → configure → start → mocked connect → end → deterministic scorecard), and `backend/prisma/e2e-seed.ts`. Extended the `EVAL_FAKE=1` hook to also bypass the ElevenLabs transcript fetch (`fakeConversationSummary`) so the deterministic path never calls the voice API, with a covering unit test. Added a gated CI `e2e` job (Postgres service container; runs only when repo var `RUN_E2E=true` + `E2E_CLERK_*` secrets), `test:e2e` scripts, gitignored Playwright artifacts, and rewrote `docs/e2e-testing.md`. The suite needs a Clerk test instance + seeded test user to run; a couple of setup-page selectors are flagged for first-run tuning.
- [x] Two-way recruiter calendar sync foundation — added Google/Outlook OAuth connection storage, signed callback state, encrypted token persistence, free/busy reads, and schedule mirroring for create/reschedule/cancel while preserving ICS email fallback. New `CalendarConnection` schema, schedule `calendarProvider/calendarEventId` fields, `/recruiter/calendar/*` API, settings connection panel, schedule-panel availability check, focused tests, env examples, and `docs/calendar-sync.md`.
- [x] Realtime notification channel — added authenticated Socket.IO `/realtime` gateway with Clerk-token handshake validation, user/org rooms, and `notification:new`, `notification:unread`, `interview:status` events. `NotificationsService.notify()` emits after persistence; `emitInterviewStatus()` fires on evaluation COMPLETED/FAILED so the candidate's "scoring…" page advances live (the 2s status poll stays as the fallback). `RedisIoAdapter` fans out through Redis when `REDIS_URL` is set and falls back to in-memory locally, the frontend root owns one realtime socket, `NotificationBell` updates immediately while keeping a five-minute safety poll, and the results page nudges its poll on `interview:status`. Added tests and `docs/realtime-notifications.md`.
- [x] Recruiter Copilot — added advisory candidate summaries and job-level shortlist generation. Backend stores cached per-candidate summaries on `SequentialInterview`, exposes `GET /recruiter/candidates/:id/copilot` and `GET /jobs/:id/shortlist`, uses Gemini JSON output with deterministic fallbacks, filters every read by org, and audits both actions. Frontend recruiter scorecards now show a Copilot reviewer brief with regenerate, job detail pages include an on-demand shortlist card, typed API clients/tests were added, and `docs/recruiter-copilot.md` documents the decision-support boundaries.
- [x] Coding-room integrity signals — turned existing live-coding behavior telemetry into a compute-on-read integrity summary without new schema. The coding room now records tab switches in addition to paste/focus events; backend `computeIntegritySignals()` returns advisory low/medium/high risk, flags, paste/focus/tab metrics, and is surfaced on candidate coding results plus recruiter live-coding stage scorecards. Added DTO/API typing, frontend displays, unit coverage, and `docs/coding-integrity-signals.md`.
- [x] Visual affect disabled by default — added backend `VISUAL_AFFECT_ENABLED` and frontend `NEXT_PUBLIC_VISUAL_AFFECT_ENABLED` feature flags, both defaulting off. When disabled, live interviews request microphone access only, do not mount the camera preview/capture pipeline, `/interviews/:id/visual-signals` no-ops with `{accepted:0}`, and evaluation skips visual summaries/prompt framing. Existing schema/service/hook remain intact for reversible re-enable. Updated env examples, docs/interview-visual-affect-analysis.md, and unit coverage.
- [x] Recruiter sidebar navigation — converted `/recruiter/*` from the old top-header menu into the shared sidebar app shell used by the candidate workspace. `AppShell`, `AppSidebar`, `TopHeader`, and `AppFooter` now accept a candidate/recruiter variant; recruiter pages get dashboard/jobs/candidates/templates/team/audit/settings in the left rail, recruiter breadcrumbs, organization switching in the header, and recruiter-specific footer links. Added EN/TR nav labels and `docs/recruiter-sidebar-navigation.md`.
- [x] Interview visual affect analysis — live voice interviews now require camera + microphone permission and show a candidate camera preview while collecting privacy-preserving browser-side visual telemetry. Added additive `VisualSignalPhase` enum, `InterviewVisualSignal` model, `InterviewEvaluation.visualConfidenceScore`, `InterviewEvaluation.visualAnalysis`, and migration `20260531100000_add_interview_visual_signals`. New `/interviews/:id/visual-signals` endpoint + `VisualSignalsService` store compact time-windowed signals (phase, confidence, nervousness, uncertainty, attention, lighting, motion) with candidate ownership checks and no raw video/images. Evaluation prompts now receive timestamp-aligned visual summaries as supporting evidence only, and the results page shows a Visual delivery panel with confidence, nervousness, uncertainty, coverage, and quality notes. `docs/interview-visual-affect-analysis.md` documents privacy constraints, capture flow, backend summary, and evaluator guardrails.
- [x] App-wide InfoHint coverage — added discoverable, hover/focus-revealed "i" helper icons (the focusable `components/ui/info-hint.tsx` button + Radix tooltip) next to feature-dense, jargon-bearing, or otherwise non-obvious UI across the app so users can learn what each table/field/section does without leaving the page. i18n'd surfaces (growth, settings, dashboard, layout) received EN+TR translation **keys** (`growth.*.hint`, `settings.language.hint`, `settings.interview.hint` — the latter two also clarify the interface-locale vs. spoken-interview-language distinction); English-hardcoded surfaces got inline hints. Leverage was applied via reusable-component `hint?: React.ReactNode` props (`FieldGroup` in `profile-setup-form.tsx`, `ListCard` in `interview/[id]/results`) so coverage scales with minimal per-call-site code. Covered: growth cards, settings (language/interview), profile-setup step-1 fields, sequential setup headings, interview results (4 list cards + detailed feedback), resume-analysis history + deep-insight ATS-probability jargon, coding results test-cases (hidden vs. visible), standalone interview setup (seniority + session-length across the technical/coding/behavioural render paths), and the job-post-interview-builder (already richly hinted). Self-documenting pages (sequential pipeline overview, `/start`, replay, public share card) and the live interview room were intentionally left clutter-free. Frontend `npm run build` compiles and `npx eslint .` reports 0 errors (only pre-existing setState-in-effect / jsx-a11y warnings).
- [x] Candidate Job Post Interview Builder — added a first-class candidate feature at `/job-post-interview-builder` with saved external job-post history, rename support, extracted title/company/seniority/skills/technologies/languages/soft-skill signals, match score, skill gaps, and preparation roadmap. Backend adds additive `CandidateJobPost` schema + migration `20260530110000_add_candidate_job_posts`, `SequentialInterview.customJobPostId`, `/candidate/job-posts` CRUD/start API, deterministic analyzer service with ownership-scoped 404s, and JD-specific sequential interview creation that passes the pasted posting into the existing interview planning/evaluation pipeline. Frontend adds typed API clients/tests, a dedicated builder UI, and a candidate dashboard entry. docs/candidate-job-post-interview-builder.md documents data model, API, frontend, and report flow.
- [x] Recruiter ops #39b — Custom email templates. Added additive `EmailTemplate` schema + migration `20260529150000_add_email_templates` (org-scoped, keyed by `RecruiterCommunicationType`, service-enforced one default per `(clerkOrgId,type)`). New `EmailTemplatesService` + `/recruiter/email-templates` controller provide CRUD with full DTO validation/Swagger, tenant 404s for cross-org ids, audit actions `email.template.{create,update,delete}`, and a pure `render()` helper for `{{jobTitle}}`, `{{candidateEmail}}`, and `{{link}}` substitution (unknown tokens render empty). Bulk candidate invites now use precedence: explicit recruiter subject/message → org default `INVITE` template rendered per candidate → original hardcoded fallback. Frontend `/recruiter/templates` now includes an Email templates tab with create/edit/delete, default checkbox, token hints, and live preview; typed API clients/actions/tests added. docs/recruiter-email-templates.md documents the data shape, API, default invariant, token contract, and fallback behavior.
- [x] Recruiter ops #39c / #42 — Scheduling + calendar invites. Added additive `InterviewScheduleStatus` enum + `InterviewSchedule` model/migration `20260530100000_add_interview_schedules` with org-scoped indexes for date, candidate flow, and job. `EmailService.send` now supports optional plain-text attachments for Resend and SMTP while keeping no-op fallback. New `InterviewScheduleService` + `/recruiter/schedules` controller support create/list/get/reschedule/cancel, validate referenced jobs/flows inside the active org, audit `interview.schedule.{create,reschedule,cancel}`, generate RFC-5545 ICS payloads with stable UID/UTC DTSTART-DTEND/SEQUENCE/METHOD REQUEST-or-CANCEL, and email the candidate immediately. Frontend candidate detail now includes a schedule panel for date/time, duration, timezone, location, meeting URL, reschedule, and cancel; typed API clients/tests added. docs/recruiter-interview-scheduling.md documents the API, ICS contract, frontend behavior, and future reminders/calendar views. Parent recruiter ops #39 is now complete.
- [x] Recruiter ops #39a — Job templates + question bank (reusable libraries). Two additive, tenant-isolated models (migration `20260529140000_add_job_templates_and_question_bank`): `JobTemplate` (org-scoped posting blueprint — name + optional title/description/seniority/stages/discipline/specialization/codingLanguage/language/scorecardTemplate JSON, idx `[clerkOrgId, updatedAt]`) and `QuestionBankItem` (reusable interview prompt — prompt/category/difficulty/tags[]/internal notes, idx `[clerkOrgId, category]`). Both under `ClerkAuthGuard + RecruiterGuard` only (no candidate data → no OrgAdminGuard). New `JobTemplatesService`/`QuestionBankService` mirror the jobs-module tenant pattern: private `getOwnedOrThrow` → cross-tenant is a **404 never 403**, all writes audited fire-and-forget (`job.template.{create,update,delete}`, `question.bank.{create,update,delete}`), `scorecardTemplate` JSON via `Prisma.InputJsonValue`/`JsonNull`, tag normalize (trim/drop-empty/de-dupe via Set), PATCH writes only provided keys (`null` clears, omit leaves untouched). New `JobTemplatesController` (`/recruiter/job-templates`, POST/GET/GET:id/PATCH/DELETE) + `QuestionBankController` (`/recruiter/question-bank`, POST/GET w/ `category`+`search` query/PATCH/DELETE), full Swagger + class-validator DTOs. (Frontend) new `/recruiter/templates` page → `TemplatesManager` client (two tabs: job templates w/ create/edit dialogs + inline delete; question bank w/ client-side stage filter + prompt search + dialogs), server actions in `app/actions/templates.ts`, new top-nav **Templates** link. `JobForm` gains an optional `templates` prop → "Start from a template" picker on the new-job page that merges non-empty defaults (incl. full scorecard rubric) without clobbering typed values. 9 new typed `lib/api.ts` clients + types. docs/recruiter-job-templates-and-question-bank.md added. Backend **37 suites / 394 tests** green; frontend **5 suites / 98 tests** green; 0 lint errors both sides.
- [x] Candidate growth (progress dashboard + in-app notification center + skill-gap tracker) — three candidate-facing surfaces built on already-persisted scorecard data (no new request-path LLM). (Progress) `GET /candidate-insights/progress` returns an oldest-first score timeline (CV/interview/overall/delivery per evaluated interview), a first/latest/best/average roll-up with signed `trend` + `trendDirection` (up/down/flat), and a per-`InterviewCategory` breakdown; empty history → `{timeline:[],summary:null,categories:[]}`. (Skill gaps) `GET /candidate-insights/skill-gaps` aggregates the per-axis `InterviewEvaluation.skillRatings` JSON keyed `category::skill` (so same axis in two categories stays distinct), each axis carrying avg/latest/sessionCount/`trend`, bucketed by two thresholds — focus (<65), developing (<80), strong (≥80) — `gaps` = non-strong weakest-first (cap 8), `strengths` = strong (cap 8), `focusInterviewId` = most recent evaluated interview for the "build a learning plan" deep link; coding skillRatings excluded in v1. (Notifications) new additive `Notification` model + `NotificationType` enum (migration `20260529130000_add_notifications`), `readAt` doubles as the read flag, rows cascade-delete with the user. `NotificationsService.notify()` is **best-effort** (swallows all errors → `Logger.warn`, returns null) so it never breaks the originating transaction; `ClerkAuthGuard`-scoped `GET /notifications` (unreadOnly/limit 1–100), `GET /notifications/unread-count`, `PATCH /notifications/:id/read` (idempotent, ownership-scoped), `POST /notifications/read-all`. Producers fan out: `InterviewsService` fires `EVALUATION_READY` for self-practice runs only (`!jobId`), `CompositeService` fires `GLOBAL_REPORT_READY`. (Frontend) new `/growth` page (summary, timeline, per-category, skill-gap tracker with deep link, empty-state CTA) reachable from the candidate sidebar ("Growth", TrendingUp icon); header `NotificationBell` polls unread-count every 60s, marks one/all read; new EN/TR `nav.growth`/`growth.*`/`notifications.*` i18n keys; 6 new typed `lib/api.ts` clients. docs/candidate-insights-module.md expanded + docs/notifications-module.md added. Backend **35 suites / 376 tests** green, frontend **5 suites / 85 tests** green, 0 lint errors.
- [x] Recruiter pipeline kanban + bulk actions — turned `/recruiter/candidates` into a dual-mode surface: a new client-side toggle (`components/recruiter/candidates-view.tsx`) flips between a drag-and-drop **kanban board** (`pipeline-kanban.tsx`, default) and the existing sortable leaderboard, both over the same org-scoped read model (no re-fetch on switch). The board has one column per `CandidatePipelineStatus` (NEW→SHORTLISTED→ADVANCED→HIRED→REJECTED), an optional job filter, and three move paths — native HTML5 drag, an accessible per-card `<select>` fallback, and a multi-select bulk bar. Moves are optimistic with rollback-on-error + `router.refresh()` re-sync. New backend `POST /recruiter/candidates/bulk-status` (`bulkUpdateCandidateStatus` service): de-dupes ids, validates every id belongs to the active org in one `findMany` → 404s the whole request on any mismatch (all-or-nothing, no partial apply), upserts inside one `retryOnUniqueConflict($transaction(...))`, audits `candidate.status.bulk-update`, returns `{updated, pipelineStatus}`; DTO caps 200 ids/request. New `bulkUpdateRecruiterCandidateStatus` api client. docs/recruiter-panel.md updated. Backend 353 tests + frontend 76 tests green, 0 lint errors.
- [x] Real Greenhouse ATS adapter — replaced the `NOT_IMPLEMENTED` Greenhouse stub with a live Harvest API client (`backend/src/ats/adapters/greenhouse.adapter.ts`). `testConnection()` validates the key via `GET /v1/users?per_page=1` (HTTP Basic = `base64("<apiKey>:")`); `pushCandidate()` creates a candidate via `POST /v1/candidates` with the mandatory `On-Behalf-Of` header (credential stored as JSON `{apiKey,onBehalfOf}` or a bare key that falls back to `externalTenantId`), derives first/last name from the email local part, then best-effort attaches the Karworks interview summary as a candidate note. All HTTP/network failures are caught → honest `{ok:false}` (never throws out of the engine). Wired into `ADAPTER_BY_PROVIDER` (Lever/Ashby/Workable stay stubs; `satisfies Record<AtsProvider,…>` exhaustiveness guard intact). New `greenhouse.adapter.spec.ts` mocks `global.fetch` (200/401/500/network/no-key, candidate-create + note, JSON vs bare-key creds, missing-`onBehalfOf` refusal, create-failure, best-effort note, name derivation); `not-implemented.adapter.spec.ts` now iterates only the stub providers + asserts Greenhouse resolves to the real class; `ats-sync.service.spec.ts` drives its honest-`ERROR` path via the still-stubbed `LEVER`. docs/gdpr-and-ats-sync.md updated. Backend build + 353 tests green, 0 new lint errors.
- [x] ATS + GDPR frontends (closed the dangling-backend gaps) — wired the two engines built last session to the UI. (ATS) `components/recruiter/ats-integration-panel.tsx` on `/recruiter/settings`: per-provider write-only credential entry (cleared after save, secret never read back), Test connection, status badge, `hasCredentials` + `lastError` surfaces; `components/recruiter/sync-to-ats-button.tsx` adds a **Push to ATS** action on the candidate detail page that only renders for providers with stored credentials. New `lib/api.ts` clients `storeAtsCredentials`/`testAtsConnection`/`syncCandidateToAts` (+ `hasCredentials`/`lastError` on the `AtsIntegration` type). (GDPR) `components/account/data-privacy-card.tsx` on candidate `/settings`: **Download my data** (token-auth fetch → `karworks-data-export.json` Blob download) + **Delete my account** (type-`DELETE` confirm dialog → `DELETE /users/me` → Clerk sign-out), fully localized via new `settings.privacy.*` keys (EN + TR). docs/gdpr-and-ats-sync.md extended with a Frontend section. Frontend build + 76 tests green, 0 lint errors.
- [x] GDPR self-service + Real ATS sync engine — (GDPR) new `GdprService` exposes candidate-only `GET /users/me/export` (Articles 15/20: full owned-data tree split into top-level keys, schema-versioned, streamed as a `karworks-data-export.json` download, 5/min) and `DELETE /users/me` (Article 17 **soft-delete/anonymize**: PII scrubbed in place inside one `$transaction`, rows kept for analytics/audit, idempotent via `User.anonymizedAt`, per-entity scrub-count response, 3/min); nullable Json cols → `Prisma.JsonNull`, required Json cols → `[]`/`{}`; audited as `gdpr.data.export` / `gdpr.account.anonymize` with self-as-tenant `clerkOrgId = userId`. (ATS) **engine + interface only** on top of the existing `AtsIntegration` status model — AES-256-GCM credential vault (`credential-cipher.ts`, `SHA-256(ATS_CREDENTIAL_KEY)`-derived key, versioned `v1:iv:tag:ct` wire format, encrypt-at-rest, never returned), `AtsProviderClient` contract + `NOT_IMPLEMENTED` adapters for Greenhouse/Lever/Ashby/Workable (`satisfies Record<AtsProvider, …>` exhaustiveness guard, `createAtsAdapter` factory), and `AtsSyncService` at `/recruiter/ats` (`PUT credentials` / `POST test` / `POST sync`, org-scoped payloads, cross-tenant → 404, honest `ERROR` + "not implemented" persisted rather than fake success); responses expose only `hasCredentials` + `lastError`. Additive migration `20260529120000_gdpr_anonymize_and_ats_credentials` (`User.anonymizedAt`, `AtsIntegration.encryptedCredentials`/`lastError`). docs/gdpr-and-ats-sync.md added. Backend **341** tests green, 0 lint errors.
- [x] Security review pass (CSV injection + IDOR) — (1) CSV formula-injection hardening: new shared `common/csv/csv.util.ts` (`csvCell`/`toCsvRow`) that RFC-4180-quotes AND neutralizes spreadsheet formula triggers (`= + - @`, leading TAB/CR) by single-quote prefixing — the OWASP mitigation — now used by all three exporters (audit, candidate leaderboard, per-job analytics). The candidate-controlled email local-part (`candidateLabel`) was the live injection vector into recruiter-opened CSVs. 12 util specs. (2) Closed two IDOR holes on the `users` controller: `GET /users/:id` and `PATCH /users/:id/role` were `ClerkAuthGuard`-only and trusted the URL `:id` — any authenticated user could read another account's full profile/PII or tamper with their role. Both now enforce `id === req.auth.sub` (403 on mismatch); every real caller already passes the session user's own id and recruiters read candidates via the org-scoped endpoints, so this is non-breaking. New `users.controller.spec.ts` (5 authz specs). (3) Tightened the bulk PDF export (heaviest endpoint: N+1 detail fetch + react-pdf render) to 10/min on top of the global 60/min. Verified solid (no change): Clerk webhook svix verification, `/users/sync` boundary, export-endpoint authz + org-scoping. Backend **313** tests green, 0 lint errors.
- [x] Duplicate sign-in password step removed — `/sign-in` now uses Clerk's headless `useSignIn()` API for one-submit email/password authentication, keeps Google/LinkedIn OAuth, and routes completed sessions through `/auth/redirect` instead of exposing Clerk's internal `/sign-in/factor-one` step
- [x] Onboarding redirect loop fixed — sign-in now resolves through `/auth/redirect`, existing users are routed by Clerk metadata or backend `User.role`, older accounts have Clerk role metadata backfilled, and only users with no role in either system see `/onboarding`
- [x] Public homepage redesigned into distinct audience experiences — Candidate now renders as a personal practice studio with live rehearsal, learning-plan, CV evidence, and benchmark sections, while Recruiter renders as an enterprise hiring operations dashboard with pipeline, candidate comparison, governance, exports, and team-review content; shared header selector and theme toggle retained
- [x] Split public homepage by audience — `/` now has Candidate and Recruiter homepage modes behind a top segmented selector, with audience-specific hero copy, workflow, modules, report preview, CTAs, and a public light/dark theme toggle in the header; frontend tests and production build verified
- [x] Light/dark mode cleanup — swept hardcoded `bg-white/N`, `border-white/N`, `bg-black/N`, `bg-zinc-{7,8,9}00`, `bg-slate-{6,7,8,9}00`, `text-white`, `text-zinc-{1,2,3,4,5}00`, `text-slate-{1,2,3,4,5}00`, page-level `bg-gradient-to-b from-slate-950 to-slate-900`, `divide-{slate,zinc}-{6,7,8,9}00`, and `bg-{slate,zinc}-950` across 26 in-app files (the marketing landing `app/page.tsx`, sign-in/sign-up, share/interview, the cinematic `interview-room`, and the LinkedIn-brand share button were intentionally excluded — they own their own dark scope); accent text (`text-{emerald,amber,red,blue}-{200,300,400}`) now paired with `dark:` variants so light mode gets readable 600/700 shades and dark mode keeps the existing washed-out 300/400; fixed the `RecruiterAnalyticsPanel` recharts to use `var(--primary)` directly (the previous `hsl(var(--primary))` was invalid CSS — our tokens are oklch, not HSL — so the bars rendered transparent in both themes); set explicit `stroke="var(--border)"` on the CartesianGrid + `var(--muted-foreground)` on axes since Tailwind utility classes don't reach into recharts' SVG output; tooltip now uses `var(--card-foreground)` for label/item colors so it stays readable on light mode; build/lint/tests all green (frontend 73/73, backend 296/296)
- [x] Per-job analytics + dashboard time series + retention enforcement + prod env hardening — `getRecruiterAnalytics` now accepts an optional `jobId` so every panel scopes to one posting; new `weeklyActivity` field returns a 12-week rolling time series (Monday-of-week UTC); shared `RecruiterAnalyticsPanel` mounted on `/recruiter` AND `/recruiter/jobs/[id]` (chart via recharts bar + line); new `RetentionModule` with `@Cron(EVERY_DAY_AT_3AM)` honors `RecruiterOrgSettings.retentionDays`, deletes completed flows + their stage interviews in one transaction, audit-logged per batch, guards 0/negative retention and 5k/org/run; production env validation extracted to `common/config/production-env.ts` with required `DATABASE_URL/CLERK_SECRET_KEY/FRONTEND_URL/REDIS_URL/GOOGLE_GEMINI_API_KEY/CLERK_WEBHOOK_SECRET`, "at least one of RESEND_API_KEY/SMTP_URL", and a localhost-FRONTEND_URL reject; CORS parses FRONTEND_URL as comma-separated allowlist; .env.example annotated with [PROD-REQUIRED] markers; backend tests **296** (+17 — retention 5, env 11, jobs analytics +1), frontend 73 still green
- [x] Recruiter reporting depth pass — audit log now supports action/actor/target-type/free-text/date-range filters, 1-indexed pagination, and OrgMember-resolved actor emails (synthetic `system` actor handled cleanly); new `/recruiter/audit/export.csv` and `/recruiter/analytics/export.csv` endpoints (both audit-logged so downloads are themselves traceable); standalone `/recruiter/candidates` leaderboard page with sort/filter (job, pipeline status, min score, free-text) replacing the dashboard-only TalentComparison widget; new top-nav `Candidates` link; 7 new audit service specs; 279 backend + 73 frontend tests green
- [x] BullMQ evaluation queue (multi-instance) — EvaluationQueueService now runs on BullMQ/Redis when REDIS_URL is set (durable, cross-replica, concurrency 1, jobId de-dupe), falling back to the in-process FIFO for local dev/CI/tests. Job state still lives on the Interview row with boot-time recovery. env + docs/detached-evaluation.md updated
- [x] Full Turkish language support foundation — first-party EN/TR dictionaries, root LanguageProvider, cookie/localStorage persistence, localized app shell/navigation/footer/theme labels, authenticated Settings page with language/theme/accessibility/interview defaults, and a legacy literal localizer that translates remaining hardcoded UI/Clerk text while screens migrate to typed keys
- [x] Recruiter job expiration — JobPosting.expiresAt migration, isJobOpen helper, public/start gates, recruiter DTO/API fields, form expiration presets/custom/no-expiry, list expiry badges, extend action, and docs/job-expiration.md
- [x] Coding language + generated pool + enterprise recruiter milestone — Java/Go/C#/C++ harness scaffolds, CodingProblem type signatures/generated metadata, generated question validator/queue, job-scoped generated catalog, recruiter pipeline status/note, org-admin delete guard, team/audit pages, CSV export, audit/email service boundaries, and docs/recruiter-enterprise-milestone.md
- [x] Generated-pool hardening follow-through — generator JSON/reference-language validation, generator/queue/typed-harness specs, Resend-backed email transport, completion + expiration email triggers, daily scheduler, and Piston `/runtimes` safety gate documented in docs/email-and-runtime-safety.md
- [x] Enterprise recruiter scorecard templates — job postings now store validated structured rubrics with pass thresholds, weighted criteria, knockout flags, recruiter form editing, service tests, and docs/recruiter-scorecard-templates.md
- [x] Enterprise recruiter analytics — org-scoped `/recruiter/analytics/summary` endpoint, funnel/job/score/stage/pipeline metrics, recruiter dashboard analytics panel, service tests, and docs/recruiter-analytics.md
- [x] Enterprise recruiter communications and compliance foundation — bulk candidate invites, per-candidate communication history model/API, audit-backed email sends, recruiter job invite UI, org settings for retention/transcript/export/scorecard policy, and docs/recruiter-communications-and-compliance.md
- [x] Enterprise recruiter collaboration and ATS foundation — shared candidate comments/tasks with resolve workflow, scorecard collaboration UI, ATS integration status model/API for Greenhouse/Lever/Ashby/Workable, settings display, audit coverage, and docs/recruiter-collaboration-and-integrations.md
- [x] Recruiter scorecard PDF export — candidate detail scorecards now expose a print-backed PDF export action using the global print stylesheet, documented with the recruiter collaboration/integration surface
- [x] Pre-production gap closure — SMTP fallback transport, candidate completion emails, org membership snapshots, soft seat limits, server-rendered single/bulk recruiter PDFs, mobile interview-room hardening, a11y lint baseline, and persisted spoken interview language
- [x] System-wide light/dark theme foundation — global tokens now define real light and dark palettes, next-themes follows system preference, shared shell/navigation/footer/card/button/table/input/data-display primitives use semantic colors, and README design guidance documents theme-safe styling
- [x] Zero-score coding completion fixed — live-coding stages with a valid score of `0` now render as COMPLETED in sequential and recruiter candidate detail responses instead of inheriting the stale child Interview PENDING status
- [x] JD-aware live interview fallback — dynamic variables now use a deterministic JD-derived plan when no backend generatedPlan exists, simple JDs count as active JD context, and jd_alignment_rule tells the voice agent to treat the JD as the source of truth; docs/jd-aware-interviews.md added
- [x] Recruiter posting drill-down — postings table now links each job to `/recruiter/jobs/[id]`, showing job-specific candidate pipelines, scores, stage badges, comparison radar, and clickable candidate names that open the existing detailed scorecard view
- [x] Recruiter magic-link candidate start fixed — job-link start button now forces a fresh Clerk token, syncs brand-new candidate accounts to the User table before creating sequential Interview rows, and `/users/sync` rejects mismatched Clerk IDs to prevent spoofed user upserts
- [x] Live interview reliability prompt contract — dynamic variables now define turn-taking, answer-completion, structured-flow, ASR repair, safer pivoting, and safe closing behavior; frontend unit coverage added; docs/interview-reliability.md documents ElevenLabs prompt/settings and the future app-owned state-machine path
- [x] Security & config review — verified secrets/CORS/validation/webhook-signatures/tenant-isolation; removed unused vulnerable socket.io deps; `npm audit fix` (backend 11→2, frontend 17→4, all criticals/highs cleared); added helmet security headers; gated Swagger out of production (ENABLE_SWAGGER opt-in); documented residuals (Next-major transitive vulns, per-instance throttler, optional Clerk org webhook) in docs/security-review.md
- [x] Production foundation — GitHub Actions CI (lint + build + test gate for both apps, parallel jobs, prisma generate, placeholder Clerk keys for the Next build); cleared the repo-wide eslint/prettier debt to 0 errors in both projects (warnings-only residual); Sentry error tracking wired (backend @sentry/nestjs with global filter + explicit capture on the eval FAILED path; frontend @sentry/nextjs via native instrumentation hooks, DSN-guarded no-op, no build-plugin risk on Next 16); docs/production-foundation.md + .env.example entries
- [x] Recruiter-panel hardening pass (E/F/G) — (E) leaderboard coding scores now resolve in ONE batch query (`CodingSubmissionService.getInterviewCodingScores`) instead of N+1 per candidate; (F) tighter per-route rate limits on the public magic-link read (30/min), `from-job` pipeline creation (10/min), and the evaluation enqueue (20/min) on top of the global 60/min; (G) typed-mock test migration (jest-mock-extended) clearing all spec eslint errors
- [x] Detached evaluation pipeline (production reliability) — POST /evaluate now enqueues + returns 202; in-process queue worker runs transcript-fetch + Gemini with bounded retries/backoff off the request path; EvaluationStatus on Interview + status endpoint; results page shows queued/processing/failed states with a Retry button; startup recovery for interrupted jobs; queue + service specs; docs/detached-evaluation.md
- [x] Recruiter candidate drill-down — GET /recruiter/candidates/:id (org-scoped) returns per-stage scorecards (score, pros/cons, detailed feedback, skill axes); leaderboard names link to /recruiter/candidates/[id]; service spec + frontend api test
- [x] Recruiter job management UI — close/reopen + delete (confirm dialog) row actions, full edit page reusing a generalized JobForm, status-colored badges, and an "create an organization first" onboarding state on the recruiter dashboard + jobs list (closes the recruiter create→manage loop)
- [x] Recruiter panel Phase 2 implemented — org-scoped candidate leaderboard endpoint/UI, stage score badges, recruiter dashboard stats, and batch comparison radar endpoint/UI with tests and docs
- [x] Recruiter panel Phase 1 implemented — Clerk Organization tenancy claims, recruiter guard, org-scoped jobs API, public job magic-link landing, tagged sequential pipeline creation, recruiter job list/create UI, migration, tests, and docs added
- [x] Candidate insights foundation implemented — protected backend endpoints for interview calibration mode, personal learning plans, authenticated portfolio preview, replay intelligence, and benchmarking; dashboard benchmark tile, result-page learning plan, replay intelligence panel, typed frontend API clients, service tests, and module docs added
- [x] Standalone homepage design experiments added — three isolated HTML concepts created under `experiments/homepage-concepts/` without changing the live app routes
- [x] Clerk auth forms polished — sign-in/sign-up text contrast, secondary links, validation text, input styling, and card spacing aligned with the dark design language
- [x] Homepage visual rhythm refined — repetitive card/table grids replaced with a cohesive hero signal preview, proof rail, narrative platform panel, timeline, and score-bar report section
- [x] Homepage command-center panel removed — landing page converted to a full-width content layout with no empty right column
- [x] Homepage login form removed — index page now routes auth actions to dedicated `/sign-up` and `/sign-in` pages while retaining a professional SaaS content panel
- [x] Homepage upgraded into a full SaaS landing page — professional content sections added and broken custom login panel replaced with the Clerk sign-up form used by `/sign-up`
- [x] Shared authenticated footer added — reusable `AppFooter` wired into candidate app shell and recruiter layout with Karworks design language styling
- [x] App-wide UI design language applied from `Login.html` — global dark/emerald tokens, shared UI primitives, app shell/navigation, split onboarding decision surface, dashboard command-center layout, sign-in/sign-up surfaces, and README design guide updated
- [x] Profile page fixed — sidebar label changed to `Profile`, saved profile data now hydrates into an edit workspace, persistent save action added, and page styling aligned with the new design language
- [x] Core data-display components created — reusable chart/table panel shell, metrics, empty states, score tokens, refreshed shared table primitives, and dashboard chart/history migrated to the pattern
- [x] Homepage redesigned from `Login.html` reference — split B2B-style landing/auth screen with evidence-led hero, trust badges, provider actions, email CTA, and production build verified ✓
- [x] Homepage auth panel wired to Clerk OAuth — LinkedIn + Google sign-in use Clerk redirect flow with `/sso-callback`; sign-up page restyled to match `Login.html` design language; frontend build verified ✓
- [x] Root project structure established (`frontend/`, `backend/`, `docs/`)
- [x] `CLAUDE.md` finalized with tech stack, Backend Strict Rules, and Vibecoding standards
- [x] `docs/architecture.md` created — full system diagram, data flows, module structure
- [x] Frontend initialized — Next.js 16 (App Router, TypeScript, Tailwind CSS, ESLint)
- [x] Backend initialized — Nest.js 11 (strict mode, TypeScript)
- [x] Backend Swagger configured — `@nestjs/swagger` at `/api/docs`, title "AI Interview API"
- [x] Backend `ValidationPipe` enabled globally (whitelist + transform)
- [x] Backend CORS configured
- [x] Frontend build verified ✓
- [x] Backend build verified ✓

### Phase 1 — Auth & User Foundation ✅

- [x] Install & configure Clerk in frontend (`@clerk/nextjs`)
- [x] Install & configure Clerk backend SDK (`@clerk/backend`) in NestJS
- [x] Implement `ClerkAuthGuard` (NestJS Guard validating JWT via `verifyToken`)
- [x] Define `CreateUserDto` + `UserResponseDto` with full `class-validator` + Swagger decorators
- [x] Implement `UsersModule` (Controller + Service + PrismaRepository pattern)
- [x] `PrismaService` + `PrismaModule` (global, lifecycle-managed)
- [x] Prisma schema: `User`, `JobPosting`, `Interview`, `Scorecard` models with enums
- [x] `npx prisma generate` — TypeScript types generated ✓
- [x] Frontend `ClerkProvider` wrapping app in `layout.tsx`
- [x] Frontend `proxy.ts` protecting `/dashboard` and `/interview` routes (Next.js 16 convention)
- [x] Both builds verified clean ✓

### Auth UX Fix — Onboarding & Routing ✅

- [x] `app/onboarding/page.tsx` — role selection UI (Candidate / Recruiter cards)
- [x] `app/onboarding/layout.tsx` — server-side redirect if role already set
- [x] `app/actions/onboarding.ts` — Server Action: writes Clerk publicMetadata + upserts DB record
- [x] `backend/src/users/dto/update-user-role.dto.ts` + `PATCH /users/:id/role` endpoint
- [x] Sign-in/sign-up: `fallbackRedirectUrl="/onboarding"` added to both Clerk components
- [x] `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` and `AFTER_SIGN_UP_URL` → `/onboarding`
- [x] `proxy.ts` — `/onboarding` added to protected routes
- [x] `top-nav.tsx` — signed-out shows Sign In + Sign Up; signed-in shows role-based dashboard link
- [x] Both backend + frontend builds verified clean ✓

### Phase 4 — Real-time AI Interview Engine ✅

- [x] Install WebSocket deps: `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io`, `ws`, `@types/ws`
- [x] `WsAuthGuard` — Clerk JWT verification for Socket.IO connections (handshake auth)
- [x] `InterviewStreamModule` — Socket.IO gateway on `/interview-stream` namespace
- [x] `InterviewGateway` — handles `start_interview`, `audio_in`, `end_interview` events
- [x] `OpenaiRealtimeService` — manages ws connections to OpenAI Realtime API, per-interview session map
- [x] Frontend: `socket.io-client` installed
- [x] `hooks/useInterviewStream.ts` — Socket.IO client hook (connect, startInterview, sendAudioChunk, endInterview)
- [x] `app/interview/[id]/page.tsx` — dark interview room UI with pulsing AI orb, mic mute, end button
- [x] `lib/user.ts` — refactored to structural `ClerkUserLike` type (works in both server and client contexts)
- [x] `docs/interview-stream-module.md` — gateway architecture, event table, hook API
- [x] Backend build verified clean ✓
- [x] Frontend build verified clean ✓

---

## 🔲 Up Next

### Tech-debt backlog — god-file decomposition (incremental, from code review)

God-files hurt review/test velocity. The `EVAL_FAKE` fixtures were extracted as the first slice (see Done); the rest are tracked here to land incrementally — each is mechanical and behavior-preserving, so do one per PR with full build/test verification:

- [ ] `frontend/lib/api.ts` (~4,900 LOC) — split per domain (`api/interviews.ts`, `api/recruiter.ts`, `api/admin.ts`, `api/credits.ts`, …) behind a barrel re-export so call sites don't churn.
- [ ] `backend/src/interviews/interviews.service.ts` (~2,000 LOC, 10 deps) — extract cohesive seams: evaluation pipeline (transcript fetch + Gemini call + persistence), coding-stage assignment, and the DTO mappers (`toResponseDto`/`toEvaluationDto`) into focused collaborators.
- [ ] `backend/src/jobs/jobs.service.ts` (~1,560 LOC) — separate job CRUD from the recruiter-candidate read models.
- [ ] Large React pages (`interview/new` ~1,590, `profile-setup-form` ~1,320, `templates-manager` ~1,280, `results` ~1,160) — extract sub-components/hooks to make them testable.

### Phase 4 — ElevenLabs Conversational AI ✅

- [x] `ELEVENLABS_API_KEY` written to `backend/.env` (never in code)
- [x] `ElevenlabsModule` — service + controller + module scaffold
- [x] `ElevenlabsService.getSignedUrl(agentId)` — fetches signed WebSocket URL via `xi-api-key` header; guards missing env var; wraps all errors as `InternalServerErrorException`
- [x] `GET /elevenlabs/token?agentId=` — protected by `ClerkAuthGuard`; returns `{ signedUrl }` to the browser
- [x] `elevenlabs.service.spec.ts` — 8 tests: happy path, correct URL+headers, URL encoding, 401, 500, network failure, missing API key
- [x] Backend: 27/27 tests passing ✓
- [x] `@elevenlabs/react` installed in frontend
- [x] `app/interview/[id]/page.tsx` — wraps room in `<ConversationProvider>`, handles RBAC redirect
- [x] `components/interview/interview-room.tsx` — full interactive room using `useConversation` hook: fetches signed URL from backend → `startSession({ signedUrl })`, pulsing orb + sound-wave bars on `isSpeaking`, mic mute toggle via `setMuted()`, End Interview → `endSession()` + navigate
- [x] `NEXT_PUBLIC_ELEVENLABS_AGENT_ID` added to `.env.local` and `.env.example`
- [x] Frontend build verified clean ✓
- [x] Frontend: 29/29 tests passing ✓

### Testing Foundation ✅

**Backend (Jest 30 + ts-jest + @nestjs/testing)**

- [x] `users.service.spec.ts` — 13 tests covering `create` (conflict), `findOne` (not found), `updateRole`, `updateProfile` (partial update, invalid input, not found), `upsertForOnboarding`
- [x] `interviews.service.spec.ts` — 6 tests covering `create` (candidateId isolation, jobId passthrough, null jobId, UUID returned, DB error propagation, PENDING status enforcement)
- [x] All 19 backend tests passing ✓

**Frontend (Jest 30 + ts-jest + Testing Library + jsdom)**

- [x] Jest + React Testing Library configured (`jest.config.ts`, `tsconfig.test.json`)
- [x] `__tests__/lib/user.test.ts` — 23 tests for `getDisplayName` (null, empty, email formats, firstName priority) and `getUserRole` (valid roles, unrecognised, null, type-guard) and RBAC routing logic
- [x] `__tests__/lib/api.test.ts` — 6 tests for `fetchUserProfile` (200, 404, 401, network error, cache header, URL construction)
- [x] All 29 frontend tests passing ✓

**Total: 48 tests, 5 test suites, 0 failures**

### Progressive Profiling ✅

- [x] Prisma schema: `bio`, `targetRole`, `techStack[]`, `experienceLevel`, `githubUrl`, `resumeUrl` added to `User`
- [x] Migration `20260415101612_add_candidate_profile_fields` applied ✓
- [x] `UpdateProfileDto` — all optional, full `class-validator` + Swagger decorators
- [x] `PATCH /users/profile` — updates profile fields for authenticated user (userId from JWT)
- [x] `UserResponseDto` updated to include all profile fields
- [x] `app/profile/setup/page.tsx` + `components/profile/profile-setup-form.tsx` — dark multi-field form with tag input, experience select, resume drop zone, Skip + Save
- [x] `lib/api.ts` — `fetchUserProfile` server-side helper
- [x] `components/dashboard/profile-banner.tsx` — amber non-intrusive nudge
- [x] `app/dashboard/page.tsx` — fetches DB profile server-side; shows banner when `targetRole`/`techStack` missing
- [x] `/profile` added to `proxy.ts` protected routes
- [x] Backend build verified clean ✓
- [x] Frontend build verified clean ✓

### Phase 5 — Deep Evaluation Scorecard ✅

- [x] Prisma: `cvText` (String?) added to `User`; new `InterviewEvaluation` model (cvScore, interviewScore, overallScore, pros[], cons[], cvDiscrepancies[], hiddenStrengths[], detailedFeedback); migration `20260416204937_add_evaluation_scorecard` applied ✓
- [x] `pdf-parse` installed — `POST /users/resume` (`FileInterceptor`, 10 MB cap, PDF-only) parses uploaded resumes into `cvText`
- [x] `UserResponseDto.hasResume` flag — drives the upload-status UI without leaking raw CV text
- [x] `ElevenlabsService.getConversationTranscript(conversationId)` — fetches post-session transcript from ElevenLabs
- [x] `InterviewsService.evaluate()` — fuses profile + `cvText` + transcript, calls OpenAI `gpt-4o-mini` via Structured Outputs (`json_schema`, `strict: true`), persists `InterviewEvaluation`, marks the interview COMPLETED; idempotent on repeat calls
- [x] `InterviewsService.getEvaluation()` — ownership-checked scorecard read for the results page
- [x] `POST /interviews/:id/evaluate` + `GET /interviews/:id/evaluation` with full Swagger decorators
- [x] Service tests cover `uploadResume` (parse + BadRequest + NotFound paths), `evaluate` (happy path, idempotency, forbidden, missing API key, empty OpenAI response), `getEvaluation`, and the ElevenLabs transcript fetcher (404 / 500 / network / missing key)
- [x] Frontend: resume dropzone in profile wizard Step 3 (drag-drop + browse, PDF validation, status states)
- [x] `InterviewRoom.handleEnd` captures `conversation.getId()` before teardown, POSTs to `/interviews/:id/evaluate`, shows an "Evaluating…" loader, navigates to `/interview/:id/results`
- [x] `/interview/[id]/results` page — recharts radial gauges (CV / Interview / Overall), Pros, Cons, CV Discrepancies, Hidden Strengths, detailed feedback; short polling for the race where the scorecard isn't yet persisted
- [x] Backend: 53 tests passing, build verified clean ✓
- [x] Frontend: 29 tests passing, build verified clean ✓

### Track A — Interview Data Flow ✅

- [x] `backend/src/interviews/` — InterviewsModule, InterviewsController, InterviewsService
- [x] `CreateInterviewDto` (optional `jobId`) + `InterviewResponseDto` with full Swagger decorators
- [x] `POST /interviews` — creates PENDING record, candidateId sourced from `request.auth.sub`
- [x] `AuthenticatedRequest` interface in `common/types/` for type-safe JWT payload access
- [x] `components/dashboard/start-interview-button.tsx` — client component: POST → navigate to `/interview/[id]` with loading state
- [x] `app/dashboard/page.tsx` — Start AI Interview button now live (was `disabled`)
- [x] `app/interview/[id]/page.tsx` — full session UUID displayed for visual confirmation
- [x] Backend build verified clean ✓
- [x] Frontend build verified clean ✓

### Phase 5 — Audio Pipeline (PCM16 + OpenAI Session Config)

- [ ] AudioWorklet processor for PCM16 mic capture in browser
- [ ] OpenAI session config event (voice, instructions, turn detection)
- [ ] Transcript persistence — write `response.audio_transcript.done` to `Interview.transcript`
- [ ] `end_interview` → commit_audio_buffer + response.create flow

### Phase 6 — Job Postings Module ✅

- [x] Define structured job DTOs (`CreateJobDto`, `UpdateJobDto`, `JobResponseDto`, `PublicJobResponseDto`) with validation + Swagger
- [x] Implement `JobsModule` (recruiter controller, public controller, service)
- [x] Wire redesigned Prisma `JobPosting` model into org-scoped service queries
- [x] Swagger docs on all job and public-job endpoints
- [x] Public magic-link flow starts a tagged sequential interview from a job posting

### Phase 7 — AI Analysis & Scorecard

- [ ] Define `ScorecardDto` (structured JSON output)
- [ ] Implement `AIService.analyzeTranscript()` (Gemini / OpenAI)
- [ ] Save scorecard to DB
- [ ] Notify candidate via WebSocket on completion

### Phase 8 — Talent Pool & Company Features

- [ ] Implement `CandidatesModule` (filtered queries by score, role)
- [ ] Highlight video generation (Cloudflare R2 integration)
- [ ] Company invite flow

### Phase 3 — Frontend Foundation ✅

- [x] shadcn v4 initialized — Radix + Nova preset, Tailwind v4 compatible
- [x] Components added: button, card, input, label, dialog, dropdown-menu, avatar, table
- [x] `next-themes` installed, `ThemeProvider` created (dark mode enforced by default)
- [x] `app/globals.css` — font variables mapped, dark theme tokens set
- [x] `app/layout.tsx` — ClerkProvider + ThemeProvider wired, `suppressHydrationWarning`
- [x] `app/sign-in/[[...sign-in]]/page.tsx` — dark-themed Clerk SignIn page
- [x] `app/sign-up/[[...sign-up]]/page.tsx` — dark-themed Clerk SignUp page
- [x] `proxy.ts` — updated to protect `/dashboard`, `/interview`, `/recruiter`
- [x] `components/layout/top-nav.tsx` — sticky nav with logo, links, UserButton
- [x] `app/dashboard/layout.tsx` + `app/dashboard/page.tsx` — candidate dashboard skeleton
- [x] `app/recruiter/layout.tsx` + `app/recruiter/page.tsx` — recruiter dashboard skeleton
- [x] `app/page.tsx` — dark landing page with CTA
- [x] Build verified clean (0 errors, 0 warnings) ✓

### Code Review Refactor ✅

- [x] `proxy.ts` — confirmed correct for Next.js 16 (middleware.ts is deprecated in v16)
- [x] RBAC guards in `dashboard/layout.tsx` + `recruiter/layout.tsx` via `getUserRole()` + `redirect()`
- [x] `lib/user.ts` — `getDisplayName()` (firstName → email prefix → "User") + `getUserRole()`
- [x] Skeletons use `animate-pulse` instead of fixed opacities
- [x] TopNav `z-50` confirmed; dialogs documented to use `z-[60]+`
- [x] `frontend/.env.example` + `backend/.env.example` created with all required keys

### Frontend UX Gaps Fix ✅

- [x] `GET /interviews` backend endpoint — lists candidate's interviews with evaluation summary (newest first)
- [x] `InterviewListItemDto` — `id`, `status`, `createdAt`, `hasEvaluation`, `overallScore`, `cvScore`, `interviewScore`
- [x] `listByCandidate` service method + 2 unit tests (with evaluations, empty list)
- [x] Dashboard real past-interviews list — `PastInterviews` component with clickable scorecard links
- [x] Dashboard stats populated from real data (completed count, avg score, last interview date)
- [x] Dashboard quick-links row: profile edit + CV status indicator
- [x] TopNav: "Profile" link for candidates
- [x] Results page "Practise again" rewired — creates a new session via `POST /interviews` (was 404 to `/interview/new`)
- [x] Profile setup form pre-fills from existing DB profile (prevents overwriting saved data)
- [x] Profile form shows loading spinner during hydration
- [x] `fetchInterviews` + `createInterview` shared API helpers in `lib/api.ts`
- [x] `StartInterviewButton` refactored to use `createInterview` helper
- [x] Backend: 55 tests passing, build verified clean ✓
- [x] Frontend: 29 tests passing, build verified clean ✓

### UI Overhaul — Theme, Motion & Navigation ✅

- [x] Light/dark theme support — `ThemeProvider` now respects system preference; `defaultTheme: "system"`, `enableSystem: true`
- [x] `ThemeToggle` component — sun/moon button in TopNav, switches between light and dark
- [x] `globals.css` — dual light/dark colour palettes with blue accent (oklch-based), custom keyframes (`float`, `glow-pulse`, `slide-up`, `fade-in`, `gradient-x`), utility classes (`.gradient-text`, `.glass`)
- [x] TopNav redesign — glassmorphism header, branded logo box, mobile hamburger menu with slide-out drawer, theme toggle, consistent nav links
- [x] Landing page full redesign — framer-motion scroll/stagger animations, animated gradient headline, glow orb backgrounds, floating particles, mock interview preview with waveform, 6-card features grid, CTA banner with gradient border, proper footer
- [x] Onboarding page — theme-aware role selection cards with hover glow effects
- [x] Profile setup form — all hardcoded `zinc-*` / `text-white` / `bg-black` replaced with semantic Tailwind tokens (`text-foreground`, `bg-muted`, `border-border`, `text-primary`, etc.)
- [x] Results page — theme-aware scorecard with TopNav, semantic colour tokens throughout
- [x] Sign-in / sign-up pages — now include TopNav for consistent navigation
- [x] Profile banner — theme-aware amber variant tokens
- [x] `framer-motion` installed for page animations
- [x] Frontend build verified clean ✓
- [x] Frontend 29 tests passing ✓

### Seamless End-to-End Candidate Flow ✅

- [x] Dashboard refactor — `ProcessTracker` stepper (5 steps: Profile → CV → CV Review → Interview → Career Report) with progress bar, `CvReviewCard` gradient CTA, `GlobalReport` link when report exists
- [x] Backend Composite Analysis Engine — `CompositeService.generateGlobalReport(userId)` fuses profile + CV + all evaluated interviews via OpenAI Structured Outputs; `GlobalReport` Prisma model with `skillMatrix Json`, `growthGap Json`, `roadmap String[]`, `executiveSummary`; migration `20260417161444_add_global_report` applied
- [x] `ReportsModule` — `GET /reports/global` (fetch existing) + `POST /reports/global/generate` (trigger generation), full Swagger decorators, `ClerkAuthGuard`
- [x] Golden Report page (`/reports/global`) — Technical Identity heading, 3-col score pills, Executive Summary, Skill Verification Matrix table, Growth Gap Analysis cards, Roadmap numbered list, Refresh/Regenerate button
- [x] Navigation glue — results page "View My Full Career Analysis" button → `/reports/global`; resume upload success state shows "Start a relevant interview" CTA; `/reports` added to protected routes
- [x] `composite.service.spec.ts` — 5 tests: getReport null/exists, generateGlobalReport happy path, user not found, no evaluations
- [x] Backend: 62 tests passing, build verified clean ✓
- [x] Frontend: build verified clean ✓

### Interactive Deep CV Analysis Report ✅

- [x] Onboarding black-screen fix — `app/onboarding/loading.tsx` fallback + `ThemeProvider` mounted-gate guards against hydration mismatch after Clerk `afterSignUpUrl` redirect
- [x] Prisma: `CvAnalysis` model (overallScore, strengths[], weaknesses[], growthAreas[], projectFeedback, marketFit); one-to-one with `User`, cascade delete; migration `20260422220037_add_cv_analysis_model` applied
- [x] `UsersService.analyzeCvWithAi(cvText, userId)` — structured mock pipeline upserted on every resume upload; TODO to wire real LLM behind `AI_EVALUATOR_API_KEY`
- [x] `UsersService.findCvAnalysis` + `regenerateCvAnalysis` + `GET /users/me/cv-analysis` + `POST /users/me/cv-analysis/regenerate` (full Swagger)
- [x] Resume upload — analysis runs non-blocking so upload never fails on LLM errors
- [x] `CvAnalysisResponseDto` — full `@ApiProperty` coverage
- [x] `/resume-analysis` web report — animated SVG radial gauge for Market Fit, Strengths / Critical Weaknesses side-by-side, Project Architecture Review, Suggested Interview Strategy playbook, re-run/regenerate, empty state
- [x] Sidebar "View CV Analysis" link added; `/resume-analysis` added to `proxy.ts` protected routes
- [x] Dashboard Quick Actions — "View CV Analysis" tile shown once a CV is on file
- [x] `buildDynamicVariables(profile, cvAnalysis)` — injects `candidate_cv_analysis` summary into ElevenLabs `dynamicVariables`
- [x] Interview room page fetches profile + CV analysis in parallel before session start
- [x] Backend: 70 tests passing (6 new for CV analysis), build verified clean ✓
- [x] Frontend: 36 tests passing (7 new), build verified clean ✓

### SOLID Storage + Real Google Gemini CV Analysis Engine ✅

- [x] `GOOGLE_GEMINI_API_KEY` stored in `backend/.env`; `.env` and `uploads/` in `.gitignore`; `.env.example` updated with Gemini/storage placeholders
- [x] `backend/src/storage/` — `IStorageProvider` interface + `STORAGE_PROVIDER` DI symbol, `LocalStorageProvider` (UUID filenames, path-traversal guard, `openStream` for local-only use), `FilesController` serving `GET /files/:name`, `@Global()` `StorageModule` registered in `AppModule`
- [x] Cloud-swap ready: binding is a one-line `useExisting: LocalStorageProvider` — replacing with S3/GCS needs zero consumer changes
- [x] `@google/generative-ai` installed; `GeminiAnalysisService` encapsulates the SDK, forces structured JSON via `responseMimeType` + `responseSchema`, never logs the API key, reads only from `process.env`
- [x] `UsersService.analyzeCvWithAi` — Gemini primary, deterministic mock fallback on missing key or Gemini error; pulls `targetRole` / `experienceLevel` / `techStack` into the prompt so Gemini can surface hidden strengths aligned with the target role
- [x] `/resume-analysis` page — "Gemini is analysing your potential..." state during regenerate; window-focus listener refetches when the tab regains focus after a fresh upload
- [x] Profile setup upload — "Gemini is analysing your potential..." subtext during parse so the wait time is explained
- [x] Backend: 81 tests passing (9 new Gemini + 2 new analyze path tests), build verified clean ✓
- [x] Frontend: 36 tests passing, build verified clean ✓

### App Shell Architecture — SaaS Dashboard Overhaul ✅

- [x] Route group `(app)` encapsulating all authenticated candidate routes (dashboard, profile, reports, interviews, billing)
- [x] `AppShell` client component — `SidebarProvider` context + `AppSidebar` + `TopHeader` + responsive content area
- [x] `AppSidebar` — collapsible sidebar with nav links (Overview, My Resumes, Interview History, AI Career Coach, Billing), Clerk `<UserButton />` and `<ThemeToggle />` pinned at bottom, collapse/expand toggle
- [x] `SidebarContext` — shared collapsed state so content area padding animates in sync
- [x] `TopHeader` — sticky header with dynamic breadcrumbs (pathname-based), premium Credits pill with glow effect
- [x] Dashboard overhauled as "Command Center" — 4 KPI cards (Interviews, Avg Score, Credits, CV Strength), Quick Actions column (Start Interview, Update Profile, Career Analysis), Recent Activity column (last 3 interviews with inline scores)
- [x] Interview History page (`/interviews`) — full table view of all past sessions with status badges and score columns
- [x] Billing placeholder page (`/billing`)
- [x] Old `TopNav`-based dashboard layout replaced; `TopNav` retained only for public pages and full-screen views (interview room, results)
- [x] `/interviews` and `/billing` added to protected routes in `proxy.ts`
- [x] Frontend build verified clean ✓

### Per-Question Coaching + Zero-Score Bug Fix ✅

- [x] Diagnosis: dashboard rows showed `interviewScore: 0` because `evaluate()` called `getConversationTranscript` immediately after the WebRTC session ended, before ElevenLabs finished STT — Gemini received an empty transcript and scored zero
- [x] `ElevenlabsService.waitForFinalTranscript(conversationId)` — polls the conversations endpoint until the status is in `FINAL_STATUSES` and the transcript array is non-empty; throws on `FAILED_STATUSES` or timeout; tolerates an early 404 for up to 5 attempts; tunable via `ELEVENLABS_TRANSCRIPT_POLL_INTERVAL_MS` (default 2000) and `ELEVENLABS_TRANSCRIPT_POLL_MAX_ATTEMPTS` (default 45)
- [x] `InterviewsService.evaluate()` switched from `getConversationTranscript` → `waitForFinalTranscript` so the evaluator never receives an empty transcript
- [x] Prisma: `questionFeedback Json?` column on `InterviewEvaluation`; migration `20260428143000_add_question_feedback` applied ✓
- [x] Evaluator schema + prompt extended: `QuestionFeedback` interface (question, candidateAnswer, feedback, suggestedAnswer, exampleToStandOut, strength) walks the transcript turn-by-turn; second-person, 4–10 entries
- [x] `EvaluationResponseDto` + frontend `InterviewEvaluation` type threaded through with `QuestionFeedbackDto`
- [x] Results page renders a collapsible per-question coaching section between the Discrepancies/Hidden-Strengths and Detailed-Feedback blocks; strength-tinted dots/chips + four colour-coded cards per row (What you said / Feedback / Stronger answer / Stand-out example)
- [x] `interviews.service.spec.ts` — fixtures + assertions extended for `questionFeedback`; mock renamed to `waitForFinalTranscript` to match the production call site
- [x] `elevenlabs.service.spec.ts` — 6 new tests for `waitForFinalTranscript`: immediate-final-status, processing→ended polling, final-status-but-empty-transcript polling, failed-status throws, timeout throws, early-404 retry
- [x] Backend: 6 suites, 115 tests passing ✓
- [x] Frontend build verified clean ✓

### Topic + Difficulty + Progress Tracking + LinkedIn Share ✅

- [x] Prisma schema: `InterviewTopic` and `InterviewDifficulty` enums (REACT, JAVASCRIPT, FRONTEND, BACKEND, ARCHITECTURE, JAVA_BACKEND × BEGINNER, INTERMEDIATE, ADVANCED) added to `Interview` model
- [x] Migration `20260424225526_add_interview_topic_difficulty` applied ✓
- [x] DTOs updated: `CreateInterviewDto` (required), `InterviewResponseDto`, `InterviewListItemDto`, `PublicInterviewDto`
- [x] `InterviewsService.findOne(id, candidateId)` and topic-aware `runEvaluator` system prompt
- [x] `GET /interviews/:id` (auth) and `GET /public/interviews/:id` (no auth, throttled 30/min) endpoints
- [x] Pre-interview picker at `/interview/new` — 6-topic grid + 3-difficulty grid + confirm CTA
- [x] Live-session page now fetches `InterviewSession` and passes `interview_topic` + `interview_difficulty` to ElevenLabs as `dynamic_variables`
- [x] Dashboard `ProgressChart` (Recharts LineChart of overallScore over time, with delta-vs-first-session trend label)
- [x] Dashboard `InterviewHistoryTable` (date, topic, level, status, CV/Int/Overall scores, link to scorecard)
- [x] Public share page at `/share/interview/[id]` (no auth, strict whitelist DTO)
- [x] Dynamic OG image at `/share/interview/[id]/opengraph-image` with topic-coloured gradient
- [x] `LinkedInShareButton` on results page header — opens LinkedIn share dialog with the share URL
- [x] Backend: 106/106 tests passing (4 new `findPublic` whitelist tests), build clean ✓
- [x] Frontend: typecheck + production build clean ✓

### Frontend UI (remaining)

- [x] Interview room skeleton — `/interview/[id]` with pulsing orb, mic mute, end button
- [x] Scorecard results page — `/interview/[id]/results` with radial gauges + pros/cons/discrepancies cards
- [ ] Wire AudioWorklet PCM16 capture into `sendAudioChunk` (obsolete — ElevenLabs SDK handles audio)

### Infrastructure

- [x] Run `prisma migrate dev --name init` — migration `20260414171124_init` applied ✓
- [x] Set real Clerk keys in `.env.local` and backend `.env` ✓

## 📌 Pending follow-ups

- [x] **Typed-mock migration for spec files (reviewer's 3A).** DONE — added
      `jest-mock-extended`; migrated the Prisma-backed specs that mock cleanly
      (jobs, interviews, composite) to `mockDeep<PrismaService>()` / `mock<T>()`,
      typed the `@google/generative-ai` `requireActual` factories, and fixed the
      `require-await` cases. Added a spec-only eslint override: `unbound-method`
      off (the `expect(mock.method)` idiom) and the `no-unsafe-*` family →
      `warn` (matching the repo's existing `no-unsafe-argument: warn`) so the
      residual jest-matcher `any` (`expect.objectContaining`) and the bespoke
      `$transaction`/tx-client mocks in users/sequential don't error. Result:
      **0 eslint errors across all spec files** (down from ~79), all 217 tests
      green, no inline casts or per-line disables. Note: the non-spec source has
      pre-existing repo-wide `prettier/prettier` debt (no lint script/CI ever
      enforced it) — a separate "format the codebase" pass, untouched here.

- [x] **Resilient evaluation pipeline (Gemini 503 retry path).** DONE —
      implemented as the detached evaluation pipeline (see Done above +
      docs/detached-evaluation.md). conversationId is persisted on enqueue, the
      evaluation runs in a background queue with bounded retries + exponential
      backoff, and the results page polls a status endpoint and shows queued /
      processing / failed (with Retry) states. Single-instance in-process queue;
      multi-instance would swap in BullMQ on the existing Redis.
