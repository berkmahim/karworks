# IDOR Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary
- Candidates analyzed: 42 (object-referencing endpoints across 16 modules)
- Vulnerable: 0
- Likely Vulnerable: 0
- Not Vulnerable: 41
- Needs Manual Review: 1

**Scope**: horizontal privilege escalation — candidate↔candidate self-data and
org↔org tenant data. Every `:id`/object-referencing route in
`backend/src/**/*.controller.ts` was enumerated, its guard chain traced
(`backend/src/common/guards/*`), and the service method it calls read to confirm
the object is actually ownership/tenant-scoped.

**Overall finding**: the codebase applies two authorization patterns with
near-total consistency, and both were verified end-to-end:

1. **Candidate self-scoping** — controllers pass `req.auth.sub` (the verified
   Clerk userId, never a body field) into the service, which either filters the
   query (`findFirst({ where: { id, candidateId } })` → 404) or fetches then
   asserts `resource.candidateId !== candidateId → ForbiddenException` (403).
2. **Recruiter org-scoping** — controllers pass `req.auth.orgId!` (the verified
   Clerk `org_id` claim) into the service, which either filters
   (`findFirst({ where: { id, clerkOrgId } })`) or fetches then asserts
   `resource.clerkOrgId !== clerkOrgId → NotFoundException` (404, so existence
   never leaks across tenants). Shared helpers `getOwnedOrThrow` /
   `getFlowForOrgOrThrow` centralize this.

`ClerkAuthGuard` (`backend/src/common/guards/clerk-auth.guard.ts:32-70`) verifies
the JWT via `@clerk/backend` `verifyToken` and attaches `req.auth = {sub, orgId,
orgRole, ...}`. `RecruiterGuard` reads the RECRUITER role from the DB (not the
token) and requires an active org. No object-level authorization was found
missing on any traced path.

The single **Needs Manual Review** item (`GET /files/:name`) is an
*unauthenticated* file endpoint with no ownership binding; because it requires no
login at all it is primarily an Unauthenticated-Access issue (see
`sast/missingauth-results.md`), but it is cross-referenced here since it also
lacks any object-ownership check.

---

## Findings

### [NEEDS MANUAL REVIEW] Unscoped stored-file retrieval — GET /files/:name
- **File**: `backend/src/storage/files.controller.ts` (lines 14-38); provider `backend/src/storage/local-storage.provider.ts` (`openStream` 76-85, `uploadFile` 37-62)
- **Endpoint**: `GET /files/:name`
- **Uncertainty**: This endpoint has **no auth guard and no ownership check** — any caller supplying a valid storage key streams the file. Storage keys are unguessable random UUIDs (`randomUUID()` + original extension, `local-storage.provider.ts:48-49`) returned only to org-scoped recruiters via `GET /recruiter/applications/submissions/:submissionId/file` → `ApplicationsService.getSubmissionFileUrl` (`applications.service.ts:994-1007`, itself `clerkOrgId`-scoped). The capability-URL (UUID) is the *only* access control; there is no binding of the file to the requesting user/tenant, so a leaked URL is usable by anyone, cross-tenant, forever. This is horizontally IDOR-adjacent but its root cause is *missing authentication*, so it is classified and detailed under `sast/missingauth-results.md` (LIKELY VULNERABLE).
- **Suggestion**: Treat as the missing-auth finding. Fix by requiring `ClerkAuthGuard` on `/files/:name` and resolving ownership (candidate owns the submission, or recruiter's `clerkOrgId` matches) before streaming — or replace with short-lived signed URLs.

---

### [NOT VULNERABLE] Interview session object access (15 endpoints)
- **File**: `backend/src/interviews/interviews.controller.ts` (lines 99-585); service `backend/src/interviews/interviews.service.ts`
- **Endpoints**: `GET/DELETE /interviews/:id`, `POST /interviews/:id/coding/auto-assign`, `GET /interviews/:id/ai-usage/scenario`, `POST /interviews/:id/ai-usage/submit`, `GET /interviews/:id/english/questions`, `POST /interviews/:id/english/submit`, `POST /interviews/:id/plan/generate`, `POST /interviews/:id/practice-question`, `POST /interviews/:id/visual-signals`, `POST /interviews/:id/evaluate`, `GET /interviews/:id/evaluation[/status]`, `GET /interviews/:id/replay`, `GET /interviews/:id/audio`
- **Protection**: Every handler passes `req.auth.sub` as `candidateId`. Each service method fetches the interview then asserts ownership: `findOne` (`interviews.service.ts:1011`), `deleteInterview` (`:1048`), `generatePlanForInterview` (`:624`), `autoAssignCodingProblems` (`:710`), `createPracticeRetry` (`:869`), `getReplay` (`:936`), `getConversationIdForCandidate` (`:985`, gates `/audio`), `getAiUsageScenario` (`:1354`), `submitAiUsageAssessment` (`:1399`), `enqueueEvaluation` (`:1255`) — all `if (interview.candidateId !== candidateId) throw new ForbiddenException(...)`. `:id` params use `ParseUUIDPipe`.

### [NOT VULNERABLE] Live-coding object access (6 endpoints)
- **File**: `backend/src/coding-interview/coding-interview.controller.ts` (lines 59-255); services `coding-submission.service.ts`, `coding-hint.service.ts`, `problem-bank.service.ts`
- **Endpoints**: `GET /coding/problems/:problemId`, `POST /coding/interviews/:interviewId/run`, `POST /coding/interviews/:interviewId/submit`, `GET /coding/interviews/:interviewId/results/:problemId`, `POST /coding/submissions/:submissionId/review`, `POST /coding/interviews/:interviewId/hint`
- **Protection**: All pass `req.auth.sub` as `candidateId`. Ownership is enforced via the parent interview row: `getProblemForCandidate` (`problem-bank.service.ts:51`), `runOrSubmit` (`coding-submission.service.ts:144`), `getLatestFinalSubmission` (`:292`), `requestHint`/`listHints` (`coding-hint.service.ts:99,207`) all check `interview.candidateId !== candidateId → Forbidden`. Critically, the submission-keyed `POST /coding/submissions/:submissionId/review` resolves ownership through the join: `getOrGenerateCodeReview` loads the submission with `include: { interview: true }` then checks `submission.interview.candidateId !== input.candidateId` (`coding-submission.service.ts:355`). Problems are additionally gated to the interview's `selectedProblemIds` (`problem-bank.service.ts:56-63`) to stop bank enumeration.

### [NOT VULNERABLE] Candidate insights per-interview reads (2 endpoints)
- **File**: `backend/src/candidate-insights/candidate-insights.controller.ts` (lines 51-71, 150-171)
- **Endpoints**: `GET /candidate-insights/interviews/:id/learning-plan`, `GET /candidate-insights/interviews/:id/replay-insights`
- **Protection**: Both call the shared helper `getOwnedEvaluatedInterview(userId, interviewId)` which does `if (interview.candidateId !== userId) throw new ForbiddenException` (`candidate-insights.service.ts:802-804`). All other insights routes are self-scoped with no object id.

### [NOT VULNERABLE] Candidate saved job posts (3 endpoints)
- **File**: `backend/src/candidate-job-posts/candidate-job-posts.controller.ts` (lines 59-95); service `candidate-job-posts.service.ts`
- **Endpoints**: `GET /candidate/job-posts/:id`, `PATCH /candidate/job-posts/:id`, `POST /candidate/job-posts/:id/start`
- **Protection**: `findOne`, `rename`, `startInterview` all resolve via `getOwnedOrThrow(id, candidateId)` → `findFirst({ where: { id, candidateId } })` returning 404 on mismatch (`candidate-job-posts.service.ts:312-321`).

### [NOT VULNERABLE] Sequential interview flow read
- **File**: `backend/src/sequential-interview/sequential-interview.controller.ts` (lines 108-129); service `sequential-interview.service.ts`
- **Endpoint**: `GET /sequential-interviews/:id`
- **Protection**: `findOne(id, candidateId)` fetches the parent then `if (parent.candidateId !== candidateId) throw new ForbiddenException` (`sequential-interview.service.ts:394-396`). `POST /from-job` scopes new flows to the posting/org server-side.

### [NOT VULNERABLE] Candidate application workflow (4 endpoints)
- **File**: `backend/src/applications/candidate-applications.controller.ts` (lines 49-166); service `applications.service.ts`
- **Endpoints**: `POST /applications/jobs/:jobId`, `GET /applications/:id`, `POST /applications/:id/withdraw`, `POST /applications/assignments/:assignmentId/submissions`
- **Protection**: `getCandidateApplication` (`applications.service.ts:461`) and `withdrawCandidateApplication` (`:473`) use `findFirst({ where: { id, candidateId: userId } })` → 404. `submitAssignment` scopes the assignment through the relation: `findFirst({ where: { id: assignmentId, application: { candidateId: userId } } })` (`:669-670`). `applyToJob` uses `req.auth.sub` for the candidate and validates job open-state.

### [NOT VULNERABLE] Notifications
- **File**: `backend/src/notifications/notifications.controller.ts` (lines 74-85); service `notifications.service.ts`
- **Endpoint**: `PATCH /notifications/:id/read`
- **Protection**: `markRead(userId, id)` → `findFirst({ where: { id, userId } })` → 404 (`notifications.service.ts`). List/unread-count/read-all are self-scoped with no object id.

### [NOT VULNERABLE] User profile + CV analysis by id (3 endpoints)
- **File**: `backend/src/users/users.controller.ts` (lines 247-275, 414-487); service `users.service.ts`
- **Endpoints**: `GET /users/:id`, `PATCH /users/:id/role`, `GET /users/me/cv-analyses/:id`
- **Protection**: `GET /users/:id` and `PATCH /users/:id/role` reject at the controller: `if (id !== req.auth.sub) throw new ForbiddenException` (`users.controller.ts:443-447, 481-485`). `findCvAnalysisById(userId, analysisId)` uses `findFirst({ where: { id: analysisId, userId } })` → 404 (`users.service.ts`). (Note: `PATCH /users/:id/role` only toggles between `CANDIDATE`/`RECRUITER` for the caller's own record — see missing-auth report for the vertical-escalation assessment; it is not IDOR.)

### [NOT VULNERABLE] Recruiter job postings + invitations (8 endpoints)
- **File**: `backend/src/jobs/jobs.controller.ts` (lines 55-181); service `jobs.service.ts`
- **Endpoints**: `GET /jobs`, `GET/PATCH/DELETE /jobs/:id`, `POST/GET /jobs/:id/invitations`, `DELETE /jobs/:id/invitations/:invitationId`, `GET /jobs/:id/shortlist`
- **Protection**: Every handler passes `req.auth.orgId!`. Reads/writes resolve via `getOwnedOrThrow(id, clerkOrgId)` → `findUnique` then `if (!job || job.clerkOrgId !== clerkOrgId) throw new NotFoundException` (`jobs.service.ts:1417-1426`). `DELETE /jobs/:id` additionally requires `OrgAdminGuard`. `shortlistForJob` calls `findOneForOrg(jobId, clerkOrgId)` before doing any work (`recruiter-copilot.service.ts:191`).

### [NOT VULNERABLE] Recruiter candidate leaderboard + drill-down (10 endpoints)
- **File**: `backend/src/jobs/recruiter-candidates.controller.ts` (lines 67-308); service `jobs.service.ts`, `recruiter-copilot.service.ts`
- **Endpoints**: `GET /recruiter/candidates[/:id][/scorecard.pdf][/collaboration][/copilot]`, `PATCH /recruiter/candidates/:id/{status,note}`, `POST /recruiter/candidates/{bulk-status,radar,:id/collaboration}`, `PATCH /recruiter/candidates/collaboration/:itemId`
- **Protection**: All pass `req.auth.orgId!`. Single-flow reads/writes use `getCandidateDetail` (`jobs.service.ts:640` `flow.clerkOrgId !== clerkOrgId → 404`) or `getFlowForOrgOrThrow` (`:1442-1454`, used by `updateCandidateStatus:684`, `updateCandidateNote:766`, `listCandidateCollaboration:1289`, `createCandidateCollaborationItem:1305`). Batch endpoints scope the whole set: `bulkUpdateCandidateStatus` uses `where: { id: { in }, clerkOrgId }` + count check (`:721-728`); `compareCandidateRadars` rejects if any id is out-of-org (`:799-816`). `updateCandidateCollaborationItem` checks `item.clerkOrgId !== clerkOrgId → 404` (`:1340`). Copilot `summarizeCandidate` routes its regenerate path through org-checked `getCandidateDetail` (`recruiter-copilot.service.ts:155`).

### [NOT VULNERABLE] Recruiter application/ATS-style workflow (9 endpoints)
- **File**: `backend/src/applications/recruiter-applications.controller.ts` (lines 53-271); service `applications.service.ts`
- **Endpoints**: `GET/POST /recruiter/applications/jobs/:jobId/workflow-version(s)`, `POST/GET /recruiter/applications`, `GET /recruiter/applications/:id`, `PATCH /recruiter/applications/:id/status`, `POST /recruiter/applications/:id/stages/:stageId/{assignments,notes}`, `PATCH /recruiter/applications/assignments/:assignmentId/deadline`, `POST .../submissions/:submissionId/review`, `GET .../submissions/:submissionId/file`
- **Protection**: All handlers pass `req.auth.orgId!`. `getRecruiterApplication` / `getApplicationRowOrThrow` use `findFirst({ where: { id, clerkOrgId } })` → 404 (`applications.service.ts:449-453, 1491-1501`). Nested objects are re-scoped: `createAssignment`/`createStageNote` verify the stage with `{ id: stageInstanceId, applicationId, clerkOrgId }` (`:583-586, 959-962`); `reviewAssignmentSubmission` scopes both assignment and submission by `clerkOrgId` (`:757-769`); `extendAssignmentDeadline` scopes by `clerkOrgId` (`:869`); `getSubmissionFileUrl` scopes the submission by `clerkOrgId` before returning a URL (`:994-1007`). Workflow-version reads/writes scope the job by `{ id: jobId, clerkOrgId }` (`:174-178, 228-232`).

### [NOT VULNERABLE] Recruiter content/config CRUD by id (email-templates, job-templates, question-bank, schedules, assessment-content)
- **Files**: `jobs/email-templates.service.ts`, `jobs/job-templates.service.ts`, `jobs/question-bank.service.ts`, `jobs/interview-schedule.service.ts`, `jobs/assessment-content.service.ts`
- **Endpoints**: `GET/PATCH/DELETE /recruiter/email-templates/:id`, `/recruiter/job-templates/:id`, `/recruiter/question-bank/:id`; `GET/PATCH /recruiter/schedules/:id` + `POST /recruiter/schedules/:id/cancel`; `PATCH/DELETE /recruiter/assessment-content/{ai-usage-scenarios,english-mcq-questions}/:id`
- **Protection**: Each service pre-checks ownership before mutating by bare id. `getOwnedOrThrow(id, clerkOrgId)` → `findFirst({ where: { id, clerkOrgId } })` is invoked at the top of every update/delete: job-templates `update:76`/`remove:127`; email-templates `update:92`/`remove:131`; question-bank `update:76`/`remove:105`; interview-schedule `reschedule:122`/`cancel` (`getOwnedOrThrow` at `:240-247`); assessment-content `updateAiUsageScenario:88`/`removeAiUsageScenario:120` + english variants via `getOwnedAiUsageScenarioOrThrow`/`getOwnedEnglishQuestionOrThrow` (`findFirst` with `clerkOrgId` + `source: AUTHORED`, `:256-280`). `interview-schedule.create` validates referenced `jobId`/`sequentialInterviewId` with `assertReferencesBelongToOrg` (`:215-234`).

### [NOT VULNERABLE] Recruiter communications history
- **File**: `backend/src/jobs/recruiter-communications.controller.ts` (lines 59-72); service `jobs.service.ts`
- **Endpoint**: `GET /recruiter/communications/candidate/:id`
- **Protection**: `listCandidateCommunications(clerkOrgId, id)` calls `getFlowForOrgOrThrow` then queries `where: { clerkOrgId, sequentialInterviewId }` (`jobs.service.ts:1189-1192`).

### [NOT VULNERABLE] ATS + Calendar (provider-keyed, org-scoped)
- **Files**: `backend/src/ats/ats.controller.ts`, `backend/src/calendar/calendar.controller.ts`; services `jobs.service.ts` (ATS upsert), `ats-sync.service.ts`, `calendar-connection.service.ts`
- **Endpoints**: `PUT/POST /recruiter/ats/:provider/*`, `GET/DELETE /recruiter/calendar/{connect,connections,free-busy,:provider}`
- **Protection**: `:provider` is an enum, not an object id. ATS routes require `OrgAdminGuard` and upsert/read by `{ clerkOrgId, provider }` (`jobs.service.ts:1377-1399`, `ats-sync.service.ts:182`). Calendar operations key on `{ clerkOrgId, clerkUserId, provider }` (`calendar-connection.service.ts:127,147,256,260`). Encrypted credentials are never returned (only `hasCredentials`).

### [NOT VULNERABLE] Candidate self-data with no object id (invitations, credits, reports, daily-challenge, coupons)
- **Files**: `jobs/candidate-invitations.controller.ts`, `credits/credits.controller.ts`, `reports/reports.controller.ts`, `daily-challenge/daily-challenge.controller.ts`, `coupons/coupons.controller.ts`
- **Endpoints**: `GET /candidate/invitations`, `GET /credits/{balance,transactions}`, `GET/POST /reports/*`, `GET /daily-challenge/today` + `POST .../today/start`, `POST /coupons/redeem`
- **Protection**: No user-supplied object identifier — every query is keyed on `req.auth.sub`: `listCandidateInvitations(req.auth.sub)`, `credits.getBalance(userId)`/`listTransactions` (`credits.service.ts:77,127`), reports keyed on the subject, daily-challenge `getTodayStatus/startTodayAttempt(candidateId)` (`daily-challenge.service.ts:42,80`), coupon `redeem` claims for the caller. Horizontal escalation is structurally impossible.

---

## Notes
- Cross-tenant recruiter access consistently returns **404** (not 403), matching the intended-safe pattern in `architecture.md` — existence never leaks across orgs. Candidate self-scoping returns **403** on ownership mismatch (`ForbiddenException`), which is acceptable for same-namespace self-data.
- No raw-SQL object lookups exist on these paths (only `coupons.service.ts` atomic claim + `health` `SELECT 1`), so there is no SQL-level scope-bypass surface for IDOR.
- The ElevenLabs webhook path also reaches `enqueueEvaluation(interviewId, conversationId, candidateId)` with `candidateId` from the signed payload; the same `interview.candidateId !== candidateId` check applies (`interviews.service.ts:1255`), and the delivery is HMAC-verified, so it is not an IDOR bypass.
