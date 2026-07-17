# Business Logic Analysis Results: Karworks (AI Video Interview Platform)

> Focused business-logic assessment. Methodology: threat-model the domain, then
> verify each scenario against real code. Every finding is grounded in
> `path:line`. Injection / authn / IDOR are explicitly out of scope here (covered
> by other passes). Credits, coupons, GDPR, enterprise-workflow, and sequential
> pipeline surfaces were all traced end-to-end.

## Executive Summary
- Scenarios analyzed: 16
- Exploitable: 1
- Likely Exploitable: 4
- Needs Manual Review: 2
- Not Exploitable: 9

---

## Findings

### [EXPLOITABLE] Interview-start credit charge bypass via client-supplied `jobId`
- **Category**: Subscription & Entitlement Bypass (credit/limit bypass)
- **File**: `backend/src/interviews/interviews.service.ts` (lines 541-581, decision at 562)
- **Endpoint**: `POST /interviews` (`CandidateInterviewsController`, `ClerkAuthGuard`, candidate self)
- **Business Rule Violated**: Every self-serve single interview must cost `CREDIT_COSTS.INTERVIEW_START` (1 credit). Only genuine recruiter magic-link screening flows are free.
- **Issue**: The charge decision is `const shouldCharge = !dto.jobId;` (line 562). `jobId` is an ordinary, optional, client-supplied DTO field (`create-interview.dto.ts:33-35`, `@IsOptional() @IsUUID()`). When any truthy `jobId` is present the code skips `credits.spend(...)` entirely. There is **no** verification that the candidate was invited to that job, that the job belongs to a recruiter, or that this is actually a recruiter-initiated flow — unlike the sequential path (`createFromJob`) which routes through `assertJobApplicationAllowed`. The single-interview `create()` performs none of those checks; it merely stores `jobId` (and leaves `clerkOrgId` null, so the forged interview never even surfaces in a recruiter pipeline).
- **Impact**: A candidate obtains unlimited free interviews, fully bypassing the credit economy that gates monetization and caps external-API cost (ElevenLabs voice minutes + Gemini evaluation per interview). The signup grant (50 credits) becomes irrelevant. High business impact: complete circumvention of the paid model plus unbounded third-party spend.
- **Proof**:
  - `interviews.service.ts:562` — `const shouldCharge = !dto.jobId;`
  - `interviews.service.ts:566-581` — when `shouldCharge` is false the interview is created with a plain `prisma.interview.create({ data })` and **no** `credits.spend`.
  - `interviews.service.ts:543` — `jobId: dto.jobId ?? null` is persisted verbatim; no lookup / invitation / ownership check anywhere in `create()`.
  - `create-interview.dto.ts:33-35` — `jobId` is a client field.
  - `schema.prisma` `model Interview` — `job JobPosting? @relation(fields: [jobId], references: [id])` is an FK, so `jobId` must reference a real posting; real posting UUIDs are freely obtainable from the unauthenticated `GET /public/jobs` directory (`public-jobs.controller.ts` / `jobs.service.ts:353`).
- **Remediation**: Do not derive "free" from a raw client field. Either (a) look the job up and only waive the charge when the candidate has a non-revoked `JobInvitation` for it (mirror `assertJobApplicationAllowed`), or (b) charge unconditionally on the self-serve `POST /interviews` endpoint and make recruiter-screening interviews a separate, server-authorized code path. Wrap the create+spend in one transaction as the charged branch already does.
- **Dynamic Test**:
  ```
  # 1. Grab any public job id (no auth needed)
  curl -s https://API/public/jobs | jq -r '.rows[0].id'   # -> <JOB_ID>

  # 2. Note starting balance
  curl -s https://API/credits/me -H "Authorization: Bearer <CANDIDATE_JWT>"

  # 3. Create an interview WITH the forged jobId
  curl -s -X POST https://API/interviews \
    -H "Authorization: Bearer <CANDIDATE_JWT>" -H "Content-Type: application/json" \
    -d '{"category":"HR","difficulty":"MID","jobId":"<JOB_ID>"}'

  # 4. Re-read balance — it is UNCHANGED (no credit spent). Repeat step 3 indefinitely.
  #    Control: repeat without jobId -> balance decrements by 1 each call.
  ```

---

### [LIKELY EXPLOITABLE] Application flow skips `adminLocked` and org-suspension gates
- **Category**: Workflow & Multi-Step Process Bypass (gating divergence)
- **File**: `backend/src/applications/applications.service.ts` — private gate at lines 1658-1662; used at 275 (`applyToJob`) and 1023 (`createApplication`); narrow job selects at 270-273 and 1013-1021.
- **Endpoint**: `POST /applications/jobs/:jobId` (`CandidateApplicationsController`, `ClerkAuthGuard`, candidate)
- **Business Rule Violated**: A candidate must not be able to engage with a posting that a platform admin has locked (`adminLocked`, a moderation/quarantine control) or that belongs to a SUSPENDED organization. The canonical gate `isJobOpen` in `job-expiration.ts:13-22` enforces `!adminLocked && status==='ACTIVE' && not-expired`, and `assertJobApplicationAllowed` additionally enforces `assertOrganizationAcceptingCandidates` (blocks SUSPENDED).
- **Issue**: The applications module reimplements its own gate, `isJobOpen(status, expiresAt)` (line 1658), which checks **only** `status === 'ACTIVE'` and expiry — it drops the `adminLocked` clause entirely. The job lookups that feed it (`select: { id, clerkOrgId, status, expiresAt }` at 272 and 1015-1020) do not even fetch `adminLocked`, and neither `applyToJob` nor `createApplication` calls `assertOrganizationAcceptingCandidates`. So a candidate holding the job UUID can create a `JobApplication` against an admin-locked posting or a suspended org, both of which the sequential-interview entry point correctly refuses.
- **Impact**: Defeats a platform-admin moderation control (locked postings — often locked precisely because they are abusive/fraudulent/under review) and lets candidates be funneled into suspended orgs' pipelines. Medium: it is a real safety/governance bypass, though the created artifact is an ATS application rather than a paid action.
- **Proof**:
  - `applications.service.ts:1658-1662` — gate omits `adminLocked`.
  - `applications.service.ts:270-277` and `1013-1025` — `adminLocked` not selected; no org-suspension check.
  - Contrast `jobs/job-expiration.ts:17-21` (canonical `isJobOpen` includes `!job.adminLocked`) and `jobs.service.ts:540-543` (`assertJobApplicationAllowed` calls `assertOrganizationAcceptingCandidates`).
  - `schema.prisma` `model JobPosting` — `adminLocked Boolean @default(false)` is a separate column from `status String`, so a status-only check never sees it.
- **Remediation**: Delete the local `isJobOpen` and import the canonical `isJobOpen(job)` from `job-expiration.ts`; add `adminLocked` to both job selects; call `assertOrganizationAcceptingCandidates(job.clerkOrgId)` (or fold the whole check into a single shared `assertJobApplicationAllowed`) before creating any application.
- **Dynamic Test**:
  ```
  # Admin locks a posting:  PATCH /admin/jobs/<JOB_ID>  (adminLocked=true)  [or suspend the org]
  # Candidate still applies:
  curl -s -X POST https://API/applications/jobs/<JOB_ID> \
    -H "Authorization: Bearer <CANDIDATE_JWT>" -H "Content-Type: application/json" -d '{}'
  # BUG: returns 201 with an application. Expected: 403 "closed or expired".
  # Compare: POST /sequential-interviews/from-job/<JOB_ID> correctly returns 403.
  ```

---

### [LIKELY EXPLOITABLE] English MCQ answer key leaked in submit response + non-atomic re-submission
- **Category**: Workflow Bypass / Reward abuse (score inflation via oracle)
- **File**: `backend/src/interviews/interviews.service.ts` (lines 1522-1594); grader `backend/src/interviews/typed-assessment.ts` (lines 46-82, esp. 59-60)
- **Endpoint**: `POST /interviews/:id/english-mcq` (submit) — candidate, self-scoped
- **Business Rule Violated**: A proficiency assessment must be graded once against a hidden key; the candidate must not learn the correct answers and re-submit to inflate the score a recruiter relies on.
- **Issue**: Two gaps combine. (1) The submit response returns `results`, and each result contains `correctIndex` and `correct` for **every** question (`typed-assessment.ts:59-60`, returned at `interviews.service.ts:1589-1594`). The read-only `getEnglishMcqQuestions` correctly omits `correctIndex`, but the grade response leaks it. (2) Re-submission is blocked only by `if (interview.evaluation) { return existing }` (line 1549). `interview.evaluation` is created **asynchronously** by the background worker (`processEvaluation`), which polls a transcript and calls Gemini (seconds of latency), and is never created at all if that worker FAILS. Until then, each submit re-grades the newly supplied answers, overwrites `englishMcqAttempt`, and re-enqueues (lines 1560-1587). There is no atomic "one submission" lock and no DB uniqueness on the attempt.
- **Concern**: A candidate submits once (arbitrary answers) → response hands back the full answer key → re-submits all-correct before the worker persists the evaluation (a comfortable window given transcript-poll + Gemini latency, and unbounded if the first evaluation FAILs). The stored MCQ attempt — the English proficiency signal recruiters screen on — becomes a forged 100%.
- **Proof**:
  - `typed-assessment.ts:53-63` — result objects include `correctIndex` and `correct`.
  - `interviews.service.ts:1589-1594` — submit returns `results` (the leaking payload).
  - `interviews.service.ts:1549-1558` — only guard against re-submit is the async-created `evaluation` relation.
  - `interviews.service.ts:1607-1625` — `evaluation` row is produced later by the worker; `processEvaluation` is the only writer.
- **Remediation**: (a) Strip `correctIndex`/`correct` from the submit response — return only `score`/`correctCount`/`totalCount`. (b) Lock submission atomically: gate on a persisted `englishMcqAttempt`/status flag set in the same `update` (e.g. `updateMany where englishMcqAttempt is null`) rather than on the async `evaluation` row, so a second submit is rejected regardless of worker timing.
- **Dynamic Test**:
  ```
  # First submit with deliberately wrong answers:
  curl -s -X POST https://API/interviews/<ENG_ID>/english-mcq \
    -H "Authorization: Bearer <JWT>" -H "Content-Type: application/json" \
    -d '{"answers":[{"questionId":"q1","selectedIndex":0}, ...]}'
  # Response leaks results[].correctIndex for every question.
  # Immediately re-submit using those correctIndex values:
  #   -> score becomes 100 and englishMcqAttempt is overwritten (evaluation not yet written).
  ```

---

### [LIKELY EXPLOITABLE] Practice-retry endpoint creates full interviews with no credit charge
- **Category**: Subscription & Entitlement Bypass (credit/limit bypass)
- **File**: `backend/src/interviews/interviews.service.ts` (lines 850-902)
- **Endpoint**: `POST /interviews/:id/practice-retry` (`interviews.controller.ts:381`), candidate, self-scoped
- **Business Rule Violated**: Starting an interview session costs credits (`CREDIT_COSTS.INTERVIEW_START`).
- **Issue**: `createPracticeRetry` builds a brand-new `Interview` row (status PENDING, inherited category/discipline/difficulty, arbitrary caller-supplied `practiceQuestion` up to 500 chars) via a bare `prisma.interview.create` with **no** `credits.spend` call. Ownership of the *source* interview is enforced (line 869), but nothing charges for or limits the number of retry interviews spawned, and each retry is a fully conductable, gradeable session. A candidate can seed one interview, then spin up unbounded free full interviews from it.
- **Concern**: Same monetization/external-cost bypass as the `jobId` finding, via a different route. Rated slightly lower because the feature is semantically a "try this question again" affordance that may be intended to be cheap — but "cheap" is currently "unmetered and unlimited," and the practice question text is attacker-controlled, so it functions as a generic free-interview factory. (Endpoint-level throttling was not confirmed on this specific route.)
- **Proof**:
  - `interviews.service.ts:875-889` — `prisma.interview.create` with no charge; compare the charged path at `interviews.service.ts:566-578`.
  - No `credits.spend` anywhere in `createPracticeRetry` (lines 850-902).
- **Remediation**: Charge `INTERVIEW_START` (or a defined retry price) atomically with the create, or cap retries per source interview / per day server-side.
- **Dynamic Test**:
  ```
  # Own any interview id <SRC>. Then, repeatedly:
  curl -s -X POST https://API/interviews/<SRC>/practice-retry \
    -H "Authorization: Bearer <JWT>" -H "Content-Type: application/json" \
    -d '{"questionText":"Explain event loops"}'
  # Each call creates a new interview; balance never decrements.
  ```

---

### [LIKELY EXPLOITABLE] Daily-challenge dedup is a non-atomic check-then-create (TOCTOU)
- **Category**: Race Conditions & Concurrency Abuse (limit bypass)
- **File**: `backend/src/daily-challenge/daily-challenge.service.ts` (lines 84-106)
- **Endpoint**: `POST /daily-challenge/start` (candidate, self-scoped)
- **Business Rule Violated**: Exactly one (free) daily-challenge interview attempt per candidate per day ("never multiple concurrent rows for one challenge").
- **Issue**: `startTodayAttempt` does `findFirst({ candidateId, dailyChallengeDate: today })` and, if none, `prisma.interview.create(...)` — a classic check-then-act with no transaction and no supporting unique constraint. `model Interview` has **no** `@@unique([candidateId, dailyChallengeDate])` (schema shows only indexes at `@@index([candidateId, createdAt])` etc.), so two concurrent requests both see "no existing row" and both insert. The dedup relied on by `getTodayStatus` is defeated.
- **Concern**: Exploitable with trivial concurrency (two parallel POSTs), yielding N free daily-challenge interviews instead of 1. Low severity — the daily challenge is a free-by-design practice feature, so the abuse is extra free practice sessions (external-API cost), not a paid-credit bypass.
- **Proof**:
  - `daily-challenge.service.ts:84-106` — sequential `findFirst` then `create`, outside any `$transaction`.
  - `schema.prisma` `model Interview` — no unique index on `(candidateId, dailyChallengeDate)`.
- **Remediation**: Add `@@unique([candidateId, dailyChallengeDate])` and catch P2002 to re-read the winner's row (the same pattern already used in `CreditsService.getOrCreateAccount` and `JobsService.ensureOrgSettings`).
- **Dynamic Test**:
  ```
  # Fire many concurrent starts for the same day:
  seq 20 | xargs -P20 -I{} curl -s -X POST https://API/daily-challenge/start \
    -H "Authorization: Bearer <JWT>"
  # Then GET /daily-challenge/today or list interviews: >1 row with today's dailyChallengeDate.
  ```

---

### [NEEDS MANUAL REVIEW] Candidate-supplied `conversationId` is trusted by evaluation without session binding
- **Category**: Workflow Bypass / integrity of scored evidence
- **File**: `backend/src/interviews/interviews.service.ts` (lines 1243-1333)
- **Endpoint**: `POST /interviews/:id/evaluate` (candidate)
- **Uncertainty**: `enqueueEvaluation` persists the client-provided `conversationId` (line 1240-1241, 1318-1325) and the worker later fetches *that* ElevenLabs conversation's transcript to produce the score. Ownership of the interview is enforced, and the evaluation is idempotent once complete, but there is no visible check that the supplied `conversationId` actually belongs to *this* interview's voice session. Whether a candidate could point evaluation at a different, higher-scoring conversation (their own prior session, or one where ideal answers were fed) depends on ElevenLabs conversation-ownership / agent semantics that are external to this repo. The signed-URL issuance (`elevenlabs.service`) and the HMAC webhook path may already constrain this.
- **Suggestion**: Confirm whether the `conversationId` is bound server-side to the interview at voice-session start (e.g. persisted when the signed URL is minted) and reject `enqueueEvaluation` when the supplied id differs. If it is only ever taken from the client at evaluate time, add a binding check. Test by evaluating interview A with interview B's `conversationId`.

### [NEEDS MANUAL REVIEW] Seat limits are tracked but never enforced
- **Category**: Quantity & Numeric Limit Violations (limit not enforced)
- **File**: `backend/src/org/org-members.service.ts` (whole file; `countForOrg` at line 78); `seatLimit` read/set only, in `jobs.service.ts:1197-1283`, `admin/enterprise.service.ts:443-467`, `admin/admin-operations.service.ts:214-257`.
- **Uncertainty**: `seatLimit` is only ever displayed alongside `seatsUsed = countForOrg(...)`; no code path blocks anything when `seatsUsed >= seatLimit`. `OrgMembersService` is explicitly a "lightweight snapshot" fed by Clerk webhooks ("Clerk remains the source of truth for auth and invites"), and this backend exposes no endpoint that adds a member, so there is no backend action that consumes a seat to gate. This appears intentional ("soft seat tracking"), meaning there is currently no in-app rule to bypass — but if the product intends `seatLimit` to actually cap recruiters, enforcement must live in Clerk (or a webhook-time rejection), which is outside this codebase.
- **Suggestion**: Confirm product intent. If seat limits are meant to be hard, enforce at the Clerk invitation boundary or reject `organizationMembership.created` webhooks that exceed `seatLimit`. No server-side gate exists today.

---

### [NOT EXPLOITABLE] Credit spend — no negative balance, no double-spend, no negative amount
- **Category**: Race Conditions / Transfer & Balance Logic
- **File**: `backend/src/credits/credits.service.ts` (lines 87-151)
- **Business Rule**: A spend must never drive the balance below zero and must not be double-applied under concurrency.
- **Protection**: Atomic conditional decrement — `updateMany({ where: { userId, balance: { gte: amount } }, data: { balance: { decrement: amount } } })` (lines 126-129) — inside a transaction (lines 99-103); `result.count === 0` ⇒ `InsufficientCreditsException` (130-133). The matched row is locked for the transaction, so the read-back `balanceAfter` is correct under concurrency. Idempotency via the globally-`@unique` `CreditTransaction.idempotencyKey` (111-121, schema confirms `@unique`). All real call sites pass fixed positive constants (`CREDIT_COSTS.*`) or admin `Math.abs(...)`, so the theoretical "negative amount = increment" path is unreachable; `CreditAccount.balance` is `Int @default(0)` with `userId @unique`.

### [NOT EXPLOITABLE] Signup grant / wallet creation idempotency
- **Category**: Reward abuse (double signup grant)
- **File**: `backend/src/credits/credits.service.ts` (lines 53-75, 219-237)
- **Business Rule**: The 50-credit signup grant is applied exactly once per user.
- **Protection**: `getOrCreateAccount` reads first, creates inside a transaction, and on the `CreditAccount.userId @unique` P2002 re-reads the winner's row (63-74). The grant is written only in `createAccountWithGrant`, which runs once per account creation. Concurrent first-access can't double-grant.

### [NOT EXPLOITABLE] Coupon over-redemption and double-redemption
- **Category**: Coupon/Voucher Abuse + Race Conditions
- **File**: `backend/src/coupons/coupons.service.ts` (lines 51-115)
- **Business Rule**: A coupon can be redeemed at most `maxRedemptions` times total and at most once per user; expiry/active enforced at redemption.
- **Protection**: Single atomic SQL claim increments `redemptionCount` only while `active`, not expired, and `redemptionCount < maxRedemptions` (61-68) — Postgres re-checks the predicate under the row lock, so concurrent claims can't exceed the cap. Per-user uniqueness enforced by `CouponRedemption @@unique([couponId, userId])` (schema confirmed); the P2002 rolls back the increment (77-89). Whole flow — claim, redemption row, `credits.grant` with idempotency key `coupon:{id}:{userId}` — is one transaction (57-104). SQL is parameterized (`${code}`). DTO forbids non-positive credits (`coupon.dto.ts:44-46` `@IsInt @IsPositive @Max`).

### [NOT EXPLOITABLE] GDPR anonymize idempotency + export scoping
- **Category**: Workflow / data-integrity
- **File**: `backend/src/users/gdpr.service.ts` (lines 47-134, 142-311)
- **Business Rule**: Anonymization is idempotent; export returns only the caller's own data.
- **Protection**: `anonymizeAccount` short-circuits when `anonymizedAt` is already set (152-158) and otherwise scrubs the whole user graph in one `$transaction` (165-291). `exportUserData` is strictly keyed on `where: { id: userId }` with only that user's nested relations, and `couponRedemptions` is filtered `where: { userId }` (78-81); `userId` is the JWT `sub`, never a body field. No cross-user leakage path observed.

### [NOT EXPLOITABLE] Enterprise status transitions + per-role authorization
- **Category**: Workflow / State-machine + privilege range
- **File**: `backend/src/admin/enterprise.service.ts` (lines 161-208, 701-864)
- **Business Rule**: Status changes must follow the lifecycle graph, and each admin role may only drive its allowed statuses/config.
- **Protection**: `updateAccount` enforces both `assertCanUpdateAccount` (role → allowed target statuses; SALES blocked from config and from ops-only states; OPERATIONS constrained; SUPPORT/unknown rejected) and `assertAllowedStatusTransition` (explicit from→to adjacency table, 815-864). Task/approval/link/config actions each have their own role assertions (764-813). Checks are defense-in-depth and complete for the enum.

### [NOT EXPLOITABLE] Sequential pipeline cannot skip stages or complete early
- **Category**: Workflow & Multi-Step Process Bypass
- **File**: `backend/src/sequential-interview/sequential-interview.service.ts` (lines 264-343, 475-593)
- **Business Rule**: A flow is COMPLETED only when every configured stage is scored; completed stages are immutable.
- **Protection**: Status is *derived*, not client-set: `deriveStatus` returns COMPLETED only when `activeSlots.every(slot => scoreBySlot[slot] !== null)` (577-593), so an unscored/skipped stage keeps the flow IN_PROGRESS. Stage rows are created up front in one transaction with the credit charge (264-335). Completed interviews are immutable: they can't be deleted (`interviews.service.ts:1051-1060`) and evaluation is idempotent (won't overwrite an existing score). ABANDONED is never resurrected (584-586).

### [NOT EXPLOITABLE] Coding submission score is server-computed, not client-supplied
- **Category**: Price/Value manipulation (trusted client score)
- **File**: `backend/src/coding-interview/coding-submission.service.ts` (lines ~200-250, 660-700)
- **Business Rule**: The coding score must reflect actual test-case execution, not a client-declared value.
- **Protection**: `passedCount` is computed from real sandbox results — `perTest.filter(p => p.passed).length` (line 210) where each `passed` is derived from the executor's output comparison (688-695); the persisted `codingSubmission` (217-245) stores server-computed `passedCount`/score via `computeCodingScore`, never a DTO field. The client submits source code, not a score.

### [NOT EXPLOITABLE] Evaluation enqueue/worker idempotency (no score overwrite / requeue abuse)
- **Category**: Workflow replay
- **File**: `backend/src/interviews/interviews.service.ts` (lines 1243-1333, 1607-1625)
- **Business Rule**: A completed evaluation/score cannot be re-triggered and overwritten.
- **Protection**: `enqueueEvaluation` returns COMPLETED with no re-enqueue when `interview.evaluation` exists (1260-1266) and no duplicate job while QUEUED/PROCESSING (1269-1278). The worker `processEvaluation` returns early if an evaluation already exists (1616-1625). Scores originate from the worker (Gemini)/server grader, not the client.

### [NOT EXPLOITABLE] Admin credit adjustment is bounded and admin-gated
- **Category**: Quantity/Value out of range
- **File**: `backend/src/admin/admin.service.ts` (lines 342-382); DTO `AdminAdjustCreditsDto.amount` `@IsInt @Min(-100000) @Max(100000)`
- **Business Rule**: Only platform admins adjust balances, within bounds.
- **Protection**: `PlatformAdminGuard` + `AdminRolesGuard` protect the route; positive → `grant(amount)`, negative → `spend(Math.abs(amount))` (355-367) so a negative never becomes an increment; amount is DTO-bounded to ±100000. Adjusting credits is an intended admin capability.

### [NOT EXPLOITABLE] Recruiter org-settings / status writes are tenant-scoped and race-safe
- **Category**: Workflow / concurrency
- **File**: `backend/src/jobs/jobs.service.ts` (lines 1197-1283, 1417-1440)
- **Business Rule**: Org settings mutations stay within the caller's tenant; first-touch creation is race-safe.
- **Protection**: All settings reads/writes key on `clerkOrgId` from the recruiter context; `ensureOrgSettings` handles the create race via P2002 re-read (1214-1237); posting access always flows through `getOwnedOrThrow` (cross-tenant ⇒ 404). No client-controlled tenant field. (Seat-limit *value* enforcement is tracked separately under Needs Manual Review.)
