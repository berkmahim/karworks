# Handoff — Task #39 "Recruiter ops" (Features 2 & 3)

**Author:** previous agent · **Date:** 2026-05-29
**Audience:** the next engineer/agent picking this up cold.

This note hands off the remainder of task **#39 "Recruiter ops"**, whose scope
(decided by the user: _"All three, in that order"_) is three features built
sequentially:

1. **#39a / task #40 — Job templates + question bank** → **DONE & shipped.**
2. **#39b / task #41 — Custom email templates** → **NOT STARTED (0 code).** ← _your job now_
3. **#39c / task #42 — Scheduling + calendar invites** → **PENDING.**

> ⚠️ The earlier session summary called #39b "in progress." That is misleading.
> Only _reading/exploration_ happened. **No EmailTemplate model, migration,
> service, controller, DTO, frontend, test, or doc exists yet.** Verified:
> `grep -n EmailTemplate prisma/schema.prisma` → empty;
> `find src -iname '*email-template*'` → empty;
> latest migration is `20260529140000_add_job_templates_and_question_bank`.

---

## 0. Standing project rules (MUST follow — from CLAUDE.md)

These are hard requirements, not suggestions:

- **NestJS decorators** everywhere (`@Controller`, `@Injectable`, `@UseGuards`).
- **DTOs with `class-validator` + `class-transformer`** — no manual validation.
- **Swagger decorators on EVERY controller class, route, and DTO property**
  (`@ApiTags`, `@ApiBearerAuth('clerk-jwt')`, `@ApiOperation`, `@ApiResponse`,
  `@ApiProperty`/`@ApiPropertyOptional`).
- **No legacy Express** (`req,res`). Use guards/interceptors/exception filters.
- **Strict TypeScript — no `any`.**
- **Built-in `Logger`**, never `console.error`.
- **Every new service / logic-heavy class MUST have a `.spec.ts`** with ≥80%
  coverage. _"Strictly forbidden from submitting a feature without its unit
  tests."_
- **Maintain `TODO.md`** (move entries to Done after each task).
- **Document new functions/classes in `docs/`.**
- **Contract-first:** define DTOs/interfaces before logic.
- **Always reply in English** even when the user writes Turkish.
- **NEVER commit unless explicitly asked.** **Never commit secrets.**
- Prisma is **pinned at 5.22** — do NOT upgrade (Prisma 7 is ESM-only and breaks
  the Nest CJS build).
- **Migrations are hand-written SQL** in dated dirs, additive only. Do NOT run
  `prisma migrate dev` (it tries to diff/reset). Create the SQL by hand, then
  `npx prisma generate`.
- **Bash tool cwd is `/Users/berkmahim/Projects/karworks/backend`.** `cd backend`
  fails. Use absolute paths, or `cd /Users/berkmahim/Projects/karworks` for
  frontend commands.

---

## 1. Feature 2 — current status

### Implemented
Nothing yet. Zero lines of Feature-2 code.

### Working today (what you build on top of)
The email + communications infrastructure Feature 2 plugs into is fully working:

- **`src/email/email.service.ts`** — `EmailService.send({ to, subject, text })`.
  Transport order: **Resend** (`RESEND_API_KEY`) → **SMTP** (`SMTP_URL`,
  nodemailer) → **logged no-op**. Errors are logged, never thrown. `EMAIL_FROM`
  defaults to `'Karworks <notifications@karworks.ai>'`. This is plain-text only
  (`text` field) — Feature 2 renders strings, not HTML, unless you choose to
  extend the transport (out of scope; see §3).
- **`src/jobs/jobs.service.ts`**
  - `sendCandidateCommunication(clerkOrgId, actorUserId, dto)` @721 — persists a
    `RecruiterCommunication` row, calls `email.send`, audits
    `candidate.communication.send`. **This is the single choke point all
    candidate email flows through.**
  - `bulkInviteCandidates(clerkOrgId, actorUserId, dto)` @765 — builds the
    invite `link` (`${FRONTEND_URL}/interview/sequential/setup?jobId=…`), a
    hardcoded default `subject` (`Interview invitation: ${job.title}`) and
    `intro`, then loops candidates calling `sendCandidateCommunication` with
    `type: INVITE`. **This is where the default-template fallback wires in.**
- **`src/jobs/recruiter-communications.controller.ts`** — `/recruiter/communications`
  (`POST`, `POST bulk-invite`, `GET candidate/:id`).
- **`enum RecruiterCommunicationType`** (`prisma/schema.prisma` @69):
  `INVITE | REMINDER | ADVANCE | REJECT | CUSTOM`. **Reuse this enum** to key
  email templates by purpose.

### Partially implemented
None.

### Not implemented (the whole feature)
Model, migration, DTOs, service, controller, default-template wiring, frontend,
tests, docs. See §2 for the full task list.

---

## 2. Remaining work for Feature 2 (the build plan)

Build it as a **near-exact mirror of the JobTemplates feature** (task #40),
which is the cleanest reference. Reference files to copy patterns from:
- `src/jobs/job-templates.service.ts` (service shape, audit, `getOwnedOrThrow`
  404, `toResponse`)
- `src/jobs/job-templates.controller.ts` (controller shape, Swagger, guards)
- `src/jobs/dto/job-template.dto.ts` (Create/Update/Response DTO trio)
- `src/jobs/job-templates.service.spec.ts` (spec shape — jest-mock-extended)

### 2a. Database / schema
Add to `prisma/schema.prisma` (after `QuestionBankItem`, ~line 460):

```prisma
/// Reusable candidate-email template, keyed by communication purpose. Org-scoped.
/// At most one row per (clerkOrgId, type) may have isDefault = true — the service
/// enforces this. body/subject support {{token}} substitution at send time.
model EmailTemplate {
  id              String                     @id @default(uuid())
  clerkOrgId      String
  createdByUserId String
  type            RecruiterCommunicationType
  name            String
  subject         String
  body            String                     @db.Text
  isDefault       Boolean                    @default(false)
  createdAt       DateTime                   @default(now())
  updatedAt       DateTime                   @updatedAt

  @@index([clerkOrgId, type])
}
```

Then write the migration **by hand** (do NOT use `migrate dev`):
- New dir: `prisma/migrations/20260529150000_add_email_templates/migration.sql`
  (bump the timestamp above the latest, `20260529140000`).
- SQL: `CREATE TABLE "EmailTemplate" (...)` with the columns above + a
  `CREATE INDEX "EmailTemplate_clerkOrgId_type_idx" ON "EmailTemplate"(...)`.
  `type` is the existing `"RecruiterCommunicationType"` enum — reference it, do
  NOT recreate it. Mirror the column SQL of an existing additive migration
  (e.g. open `20260529140000_add_job_templates_and_question_bank/migration.sql`).
- Run `cd /Users/berkmahim/Projects/karworks/backend && npx prisma generate`
  to refresh the client (so `prisma.emailTemplate` types exist).

### 2b. DTOs — `src/jobs/dto/email-template.dto.ts`
Mirror `job-template.dto.ts`. Three classes:
- `CreateEmailTemplateDto`: `type` (`@IsEnum(RecruiterCommunicationType)`,
  required), `name` (`@IsString` `@MinLength(2)` `@MaxLength(120)`), `subject`
  (`@IsString` `@MinLength(2)` `@MaxLength(200)`), `body` (`@IsString`
  `@MinLength(1)` `@MaxLength(8000)` — `@db.Text`), `isDefault?`
  (`@IsBoolean` `@IsOptional`). `clerkOrgId`/`createdByUserId` come from the
  session, **never the body**.
- `UpdateEmailTemplateDto`: all optional. `type` is best treated as **immutable
  after create** (omit it from update, or allow it — your call; simpler to omit).
  `name`/`subject`/`body`/`isDefault` optional.
- `EmailTemplateResponseDto`: `id`, `clerkOrgId`, `type`, `name`, `subject`,
  `body`, `isDefault`, `createdByUserId`, `createdAt`, `updatedAt`. Swagger on
  every property.

### 2c. Service — `src/jobs/email-templates.service.ts` (+ `.spec.ts`)
Mirror `JobTemplatesService`. Inject `PrismaService` + `AuditService`.
Methods:
- `create(clerkOrgId, createdByUserId, dto)` → if `dto.isDefault`, **unset the
  current default for that `(clerkOrgId, type)` inside a `prisma.$transaction`**
  before/with the insert, so only one default per type survives. Audit
  `email.template.create`.
- `findAllForOrg(clerkOrgId)` → newest-first (or group by type — your call;
  `orderBy: [{ type: 'asc' }, { updatedAt: 'desc' }]` reads well in the UI).
- `findOneForOrg(id, clerkOrgId)`.
- `update(id, clerkOrgId, actorUserId, dto)` → `getOwnedOrThrow` first; if
  `dto.isDefault === true`, unset siblings in a transaction. Audit
  `email.template.update`.
- `remove(id, clerkOrgId, actorUserId)` → audit `email.template.delete`.
- **`getDefaultForType(clerkOrgId, type)`** → `findFirst({ where: { clerkOrgId,
  type, isDefault: true } })`. Returns the row or `null`. Used by the wiring in §2e.
- **`render(template, vars: Record<string, string>)`** → pure helper, replaces
  `{{key}}` with `vars[key]`. Recommended impl: `text.replace(/\{\{(\w+)\}\}/g,
  (_, k) => vars[k] ?? '')` applied to both subject and body. Returns
  `{ subject, body }`. **Unit-test this in isolation** (unknown token → empty
  string; repeated tokens; tokens in both subject and body).
- private `getOwnedOrThrow(id, clerkOrgId)` → `findFirst({ where: { id,
  clerkOrgId } })`, throw `NotFoundException` (404, **never 403** cross-tenant).
- private `toResponse(row)`.

**Define the token contract** (document it in the DTO and the feature doc). At
minimum, for the INVITE flow the available tokens are: `{{jobTitle}}`,
`{{candidateEmail}}`, `{{link}}`, `{{orgName}}` (if you can resolve it). Keep the
set small and documented so recruiters know what they can type.

### 2d. Controller — `src/jobs/email-templates.controller.ts`
Mirror `job-templates.controller.ts` exactly:
- `@ApiTags('recruiter-email-templates')`, `@ApiBearerAuth('clerk-jwt')`,
  `@UseGuards(ClerkAuthGuard, RecruiterGuard)`,
  `@Controller('recruiter/email-templates')`.
- `POST /` → create; `GET /` → list; `GET /:id` → one (`ParseUUIDPipe`);
  `PATCH /:id` → update; `DELETE /:id` → `@HttpCode(204)` remove.
- Pull `req.auth.orgId!` + `req.auth.sub` from `AuthenticatedRequest`.
- **No `OrgAdminGuard`** — email templates hold no candidate data, same as job
  templates (RecruiterGuard is sufficient).

### 2e. Register + wire
- **`src/jobs/jobs.module.ts`**: add `EmailTemplatesController` to `controllers`
  and `EmailTemplatesService` to `providers`. (Pattern already there for
  JobTemplates/QuestionBank.) If `sendCandidateCommunication`/
  `bulkInviteCandidates` will call `EmailTemplatesService`, inject it into
  `JobsService` (constructor) — both live in the same module so no export needed.
- **Wire the default-template fallback in `bulkInviteCandidates`
  (`jobs.service.ts` @765):** before the hardcoded `subject`/`intro`, look up
  `emailTemplates.getDefaultForType(clerkOrgId, INVITE)`. If found and the
  recruiter did **not** override (`dto.subject`/`dto.message` empty), `render` it
  with `{ jobTitle: job.title, link, candidateEmail }` and use the result.
  **Preserve current behavior as the fallback** when no default template exists.
  Order of precedence: explicit DTO value → org default template → current
  hardcoded string.
- Optionally do the same for other types (REMINDER/ADVANCE/REJECT) if/when those
  send paths exist — today only INVITE has a bulk path, so INVITE is the must-do.

### 2f. Tests (mandatory)
- `email-templates.service.spec.ts` — mirror `job-templates.service.spec.ts`.
  Use `mockDeep<PrismaService>()` + `mockReset` in `beforeEach`; shallow
  `AuditService` mock `{ record: jest.fn().mockResolvedValue(undefined) }`.
  Cover: create (+ default-unset transaction), list, findOne, update (+ default
  flip), delete, **cross-tenant 404**, `getDefaultForType` hit/miss, and
  **`render`** (token substitution, unknown token, both fields).
- Extend `jobs.service.spec.ts` if you add template lookup to
  `bulkInviteCandidates` — assert: default template renders when present; falls
  back to hardcoded copy when absent; explicit DTO subject/message still wins.
- Backend baseline before you start: jobs/templates specs are green. Keep them so.

### 2g. Frontend
Mirror the **JobTemplates frontend** (task #40) — that's the closest analog:
- **`frontend/lib/api.ts`**: add `EmailTemplate` interface +
  `CreateEmailTemplateInput`/`UpdateEmailTemplateInput` types, and typed clients
  `fetchEmailTemplates(token)`, `fetchEmailTemplate(id, token)`,
  `createEmailTemplate(token, input)`, `updateEmailTemplate(token, id, input)`,
  `deleteEmailTemplate(token, id)`. List fetchers fail soft (`[]`/`null`);
  mutators throw with backend status + body. Cover in
  `frontend/__tests__/lib/api.test.ts` (mirror the job-template helper tests).
- **Server actions**: `frontend/app/actions/` — `requireToken()` via
  `auth().getToken()` server-side; create/update/delete actions;
  `revalidatePath(...)` the management page.
- **Management UI**: either add an **"Email templates" tab** to the existing
  `frontend/components/recruiter/templates-manager.tsx` (it already has a
  state-based tab switcher — **there is no `tabs` UI component**, use the
  existing `TabButton` pattern), or a dedicated page under `app/recruiter/`.
  Recommended: add a third tab to the templates manager so all reusable assets
  live together at `/recruiter/templates`. The editor captures `type` (select
  from the 5 enum values), `name`, `subject`, `body`, `isDefault` (checkbox),
  with a visible hint listing the available `{{tokens}}`.
- **Apply on send**: the communications/invite UI (wherever bulk-invite is
  triggered) can offer a "use template" picker that pre-fills subject/body from a
  selected template; the backend default fallback already covers the
  no-selection case.
- Recruiter routes live under `app/recruiter/` (NOT the `(app)` group). Client
  pages use `useAuth().getToken()`; server components/actions use
  `auth().getToken()`. i18n via `useLanguage()` `t(key)`.
- **Read `node_modules/next/dist/docs/` before writing Next code** — per
  `frontend/AGENTS.md`, this Next.js (v16) has breaking changes vs training data.

### 2h. AI / Gemini
**None.** Feature 2 is pure CRUD + string token substitution. No model calls, no
prompt changes. (Do not over-engineer "smart" template generation — out of scope.)

### 2i. Docs + TODO
- New `docs/recruiter-email-templates.md` (mirror
  `docs/recruiter-job-templates-and-question-bank.md`): purpose, data shape,
  API table, service logic (default-per-type invariant, render token contract,
  404 pattern, audit actions), frontend, future use.
- `TODO.md`: add a Done entry summarizing #41; mark task **#41 completed**.

### Edge cases to handle
- **Default uniqueness:** only one `isDefault=true` per `(clerkOrgId, type)`.
  Enforce in the service via transaction (DB has no partial-unique index unless
  you add one — a transactional unset is simpler and matches the codebase style).
- **Unknown `{{tokens}}`** in a recruiter's body → render to empty string, never
  leave literal `{{foo}}` in the sent email.
- **Type immutability:** decide whether `type` can change on update; simplest is
  to omit `type` from `UpdateEmailTemplateDto`.
- **Cross-tenant:** every read/write filters on `clerkOrgId`; cross-tenant id →
  404.
- **Empty/whitespace** subject/body after trim → reject via DTO `@MinLength`.
- **Deleting the default** → allowed; the send path falls back to hardcoded copy.

---

## 3. Known issues / blockers
- **No blockers.** All dependencies exist (`EmailService`, audit, guards, enum,
  Prisma). `nodemailer` is already installed and used.
- **Design decisions still open (pick one, document it):**
  1. **Templates manager tab vs. dedicated page** — recommend a 3rd tab in the
     existing `templates-manager.tsx`.
  2. **Token set** — define and document the exact `{{tokens}}` per type. INVITE
     needs `jobTitle`, `link`, `candidateEmail` at minimum.
  3. **Plain-text vs HTML email** — `EmailService` currently sends `text` only.
     Keep plain-text for this feature (recommended). HTML email would require
     extending `SendEmailInput`/transports — treat as a separate task.
  4. **Which send paths consume defaults** — INVITE (bulk) is the must-wire;
     others are nice-to-have.
- **Auth/authz:** RecruiterGuard is correct (no candidate data). Do not add
  OrgAdminGuard. Never accept `clerkOrgId`/`createdByUserId` from the body.
- **Data persistence:** none of the new code touches candidate data; GDPR
  soft-delete rules don't apply to templates (hard delete is fine for an
  org's own reusable templates).

---

## 4. Recommended next steps (exact order)

1. **Inspect first (read these, in order):**
   - `docs/recruiter-job-templates-and-question-bank.md` (the analog you mirror)
   - `src/jobs/job-templates.service.ts`, `…controller.ts`,
     `dto/job-template.dto.ts`, `job-templates.service.spec.ts`
   - `src/jobs/jobs.service.ts` @721–791 (`sendCandidateCommunication`,
     `bulkInviteCandidates`) — the wiring target
   - `src/email/email.service.ts`
   - `prisma/schema.prisma` @69 (enum) and @460 (where to add the model)
2. **Set task state:** task #41 is already `in_progress`. Keep it there.
3. **Build in this order:** schema model → hand-written migration →
   `npx prisma generate` → DTOs → service (+ `render`/`getDefaultForType`) →
   service spec → controller → register in `jobs.module.ts` → wire
   `bulkInviteCandidates` fallback → jobs.service spec update → frontend api
   clients (+ test) → server actions → UI tab → docs → TODO.
4. **Commands to run (cwd = backend unless noted):**
   - `npx prisma generate` (after schema edit)
   - `npm run build` (type-check)
   - `npx eslint "src/**/*.ts"` (lint — warnings OK, errors fail)
   - `npm test` (or `npm test -- email-templates` while iterating)
   - Frontend: `cd /Users/berkmahim/Projects/karworks/frontend && npm run build
     && npx eslint . && npm test`
   - Migration sanity (optional, scratch DB): `npx prisma migrate deploy`
5. **Do NOT commit** unless the user asks.

---

## 5. Feature 2 acceptance criteria

Feature 2 is **complete** when all of the following hold:

- **Schema/migration:** `EmailTemplate` table + index applied additively
  (`prisma migrate deploy` clean on a scratch DB); `npx prisma generate`
  produces `prisma.emailTemplate`.
- **API:** `/recruiter/email-templates` supports POST/GET/GET:id/PATCH:id/
  DELETE:id, all org-scoped, Swagger-documented, RecruiterGuard-gated. A template
  from another org returns **404**, not 403.
- **Default invariant:** creating/updating a template with `isDefault=true`
  leaves exactly one default per `(org, type)`.
- **Rendering:** `render()` substitutes `{{tokens}}`; unknown tokens → empty
  string; never leaks literal `{{…}}`.
- **Send wiring:** a recruiter who set a default INVITE template and triggers
  **bulk invite without overriding subject/message** gets the **rendered
  template** copy in the sent `RecruiterCommunication` row + email; with no
  default template, behavior is **identical to today** (hardcoded copy); an
  explicit subject/message in the request **still wins**.
- **Tests:** `email-templates.service.spec.ts` green (CRUD + 404 + default flip +
  `render` + `getDefaultForType`); jobs.service spec covers the fallback
  precedence; frontend api test covers the new clients. `npm run build`,
  eslint, and `npm test` pass on both backend and frontend.
- **Frontend flow (recruiter):** can create/edit/delete templates from
  `/recruiter/templates`, mark one default per type, see the `{{token}}` hint,
  and preview the body. Tenant-isolated (only own org's templates listed).
- **Docs/TODO:** `docs/recruiter-email-templates.md` written; `TODO.md` Done
  entry added; task #41 marked completed.
- **Behavioral checks:**
  - _Recruiter:_ manages templates, sees only their org's, sets defaults.
  - _Admin:_ no extra gating needed (RecruiterGuard suffices); verify a
    non-recruiter (candidate) is rejected by the guard.
  - _Candidate:_ receives the rendered invite email; no template-management
    surface is exposed to candidates.

---

## 6. Feature 3 — #39c / task #42 — Scheduling + calendar invites (PENDING)

**Purpose:** let recruiters schedule a candidate's interview at a specific time
and send a calendar invite (ICS) so it lands on the candidate's calendar; support
reschedule and cancel.

**Dependency:** independent of Feature 2 at the code level, but build it **after**
Feature 2 per the user's "in that order" directive. It reuses the same
`EmailService` and (optionally) the Feature 2 email templates for the
schedule/reschedule/cancel notification copy.

**Build plan (mirror the same module conventions):**
- **Schema:** new `InterviewSchedule` model — `id`, `clerkOrgId`,
  `sequentialInterviewId?` / `jobId?`, `candidateEmail`, `scheduledStart`
  (DateTime), `scheduledEnd?` / `durationMinutes`, `timezone`, `status`
  (`SCHEDULED | RESCHEDULED | CANCELLED | COMPLETED`), `createdByUserId`,
  `location`/`meetingUrl?`, `createdAt`/`updatedAt`, `@@index([clerkOrgId,
  scheduledStart])`. New enum `InterviewScheduleStatus`. Hand-written additive
  migration (next timestamp after Feature 2's).
- **Service** `InterviewScheduleService` (+ spec): create/list/get/reschedule/
  cancel, org-scoped `getOwnedOrThrow` 404, audit
  `interview.schedule.{create,reschedule,cancel}`.
- **ICS generation:** produce an RFC-5545 `.ics` string (VCALENDAR/VEVENT with
  `UID`, `DTSTART`/`DTEND` in UTC, `SUMMARY`, `DESCRIPTION`, `ORGANIZER`,
  `ATTENDEE`, `STATUS`, and `SEQUENCE` bumped on reschedule, `METHOD:CANCEL` on
  cancel). Either hand-roll (small, no dep) or add a lib like `ics`. Attach via
  the email transport — **note:** `EmailService.send` currently has no
  attachment support, so you must extend `SendEmailInput`/the Resend + SMTP
  paths to carry an ICS attachment (Resend supports `attachments`; nodemailer
  supports `icalEvent`/`attachments`). This is the main net-new infra for
  Feature 3 — scope it explicitly.
- **Controller** `/recruiter/schedules` (or nested under candidates): POST
  create, GET list (filter by job/candidate/date), PATCH reschedule, POST/DELETE
  cancel. Full Swagger, RecruiterGuard.
- **Frontend:** scheduling UI (date/time picker + timezone), reschedule/cancel
  actions on the candidate detail page, and a list/calendar view. Uses existing
  ui components (no date-picker component exists — check `components/ui/` and add
  one or use native input).
- **Tests:** service spec (CRUD + reschedule SEQUENCE bump + cancel + 404),
  ICS-generation unit test (valid VEVENT, UTC conversion, cancel method),
  email-attachment path test, frontend api client test.
- **Docs/TODO:** `docs/recruiter-interview-scheduling.md`; mark task #42
  completed.

**Open product/technical decisions for Feature 3:**
- **Calendar transport:** ICS attachment only, or also generate Google/Outlook
  "add to calendar" links? (ICS attachment is the portable baseline — recommend
  starting there.)
- **Timezone source of truth:** store UTC + an IANA tz string; render in the
  recruiter's/candidate's tz.
- **Conflict detection / availability:** out of scope for v1 unless the user
  asks — v1 is "set a time, send an invite, allow reschedule/cancel."
- **Reminder emails:** could reuse the job-expiration scheduler pattern
  (`src/jobs/job-expiration*.ts` + the email scheduler from task #31) to send a
  "your interview is tomorrow" reminder. Confirm with the user before building.
- **Whether scheduling attaches to the recruiter-flow only** (jobId present) or
  also self-serve flows.

**Closeout for #39:** after #42 ships, update `TODO.md` and mark the parent
task **#39 completed**.

---

## 7. Quick reference — files you will touch (Feature 2)

| Layer | File | Action |
| --- | --- | --- |
| Schema | `prisma/schema.prisma` | add `EmailTemplate` model (~L460) |
| Migration | `prisma/migrations/20260529150000_add_email_templates/migration.sql` | new, hand-written |
| DTO | `src/jobs/dto/email-template.dto.ts` | new (mirror `job-template.dto.ts`) |
| Service | `src/jobs/email-templates.service.ts` | new (mirror `job-templates.service.ts`) |
| Spec | `src/jobs/email-templates.service.spec.ts` | new |
| Controller | `src/jobs/email-templates.controller.ts` | new (mirror `job-templates.controller.ts`) |
| Module | `src/jobs/jobs.module.ts` | register controller + provider; inject into JobsService |
| Wiring | `src/jobs/jobs.service.ts` (`bulkInviteCandidates` @765) | default-template fallback |
| Spec | `src/jobs/jobs.service.spec.ts` | extend for fallback precedence |
| FE api | `frontend/lib/api.ts` (+ `__tests__/lib/api.test.ts`) | clients + types + tests |
| FE actions | `frontend/app/actions/` | server actions |
| FE UI | `frontend/components/recruiter/templates-manager.tsx` | add "Email templates" tab |
| Docs | `docs/recruiter-email-templates.md` | new |
| Tracking | `TODO.md` | Done entry; mark #41 complete |
