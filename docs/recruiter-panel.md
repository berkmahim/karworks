# Recruiter Panel Phase 1

## Purpose

The recruiter panel lets a company create organization-scoped job postings,
configure which interview stages candidates should run, and share a public
candidate link. Candidates who start from that link create a tagged sequential
interview flow so future recruiter dashboards can query by organization and job.

## Tenancy Model

Phase 1 uses Clerk Organizations as the tenant boundary. The backend reads the
active organization from Clerk session-token claims and stores the `clerkOrgId`
string directly on rows that need isolation:

- `JobPosting.clerkOrgId`
- `SequentialInterview.clerkOrgId`
- `Interview.clerkOrgId`

There is no local `Organization` table in v1. Recruiter endpoints always filter
by `req.auth.orgId`; client-provided organization ids are ignored.

## Manual Clerk Setup

These settings must be configured in Clerk before recruiter jobs work in a real
environment:

1. Enable Clerk Organizations.
2. Ensure recruiters create or select an active organization before visiting
   `/recruiter/jobs`.
3. Add organization claims to the session-token JWT template. The backend reads
   both legacy flat claims and Clerk's compact `o` claim shape:
   - `org_id`
   - `org_role`
   - or `o.id` / `o.rol`
4. Keep `metadata.role` / public metadata role syncing to the local `User.role`
   flow. `RecruiterGuard` trusts the database `User.role`, not a JWT role claim.

## Backend Surface

Recruiter routes are protected by `ClerkAuthGuard` and `RecruiterGuard`.

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/jobs` | Create a job posting in the active organization. |
| `GET` | `/jobs` | List postings for the active organization. |
| `GET` | `/jobs/:id` | Read one posting, scoped to the active organization. |
| `PATCH` | `/jobs/:id` | Update posting fields or status. |
| `DELETE` | `/jobs/:id` | Delete one organization-owned posting. |
| `GET` | `/public/jobs/:id` | Public candidate-facing projection for magic-link landing. |
| `POST` | `/sequential-interviews/from-job` | Candidate starts the posting's configured pipeline. |
| `GET` | `/recruiter/candidates?jobId=` | Organization-scoped candidate leaderboard rows. |
| `POST` | `/recruiter/candidates/radar` | Batch radar comparison for 2-3 selected candidate flows. |

## Data Flow

1. Recruiter signs in and selects a Clerk Organization.
2. Recruiter creates a `JobPosting` with title, description, seniority, stages,
   language, and optional technical/coding hints.
3. Recruiter copies:
   `/interview/sequential/setup?jobId=<uuid>`.
4. Candidate opens the link. The setup page reads `/public/jobs/:id` without
   auth so it can render before sign-in.
5. Candidate signs in and clicks start.
6. Frontend calls `POST /sequential-interviews/from-job`.
7. Backend reads the job config and creates only the configured child
   `Interview` rows. The parent and child rows are tagged with `jobId` and
   `clerkOrgId`.

## Design Constraints

- Stage configuration is shared-for-v1: one seniority, one JD, one language,
  optional technical hints, and optional coding language apply to the pipeline.
- Public job reads expose only title, description, seniority, stages, language,
  coding language, and open/closed state.
- Organization isolation is enforced server-side with `req.auth.orgId`.
- A closed posting can still be viewed publicly, but cannot start a new
  candidate pipeline.
- Public link uuids are treated as unguessable for v1; no separate share-token
  table exists yet.

## Frontend Routes

- `/recruiter/jobs` lists organization-scoped postings and copy-link actions.
- `/recruiter/jobs/new` creates a posting.
- `/recruiter` shows live recruiter stats and an interactive talent panel: an
  org-scoped candidate leaderboard with selection checkboxes (tick 2–3 scored
  candidates) wired to an overlay radar comparison. The radar is seeded
  server-side with the top two scored candidates and refetches on re-selection.
- `/interview/sequential/setup?jobId=<uuid>` renders the public candidate
  landing and starts the tagged pipeline after sign-in.
- `/recruiter/candidates/[id]` is the candidate drill-down: leaderboard names
  link here to show per-stage scorecards (score, strengths, weaknesses,
  detailed feedback and skill axes), backed by
  `GET /recruiter/candidates/:sequentialInterviewId` (org-scoped, 404 across
  tenants).

## Phase 2 Read Models

The leaderboard and radar comparison are schema-free projections over Phase 1
data:

- Leaderboard rows come from `SequentialInterview` records where
  `clerkOrgId = req.auth.orgId`, optionally filtered by `jobId`.
- Voice-stage scores come from `InterviewEvaluation.overallScore`.
- Coding-stage scores reuse `CodingSubmissionService.getInterviewCodingScore`.
- Radar axes aggregate voice `InterviewEvaluation.skillRatings` and coding
  `CodingSubmission.codeReview.skillRatings`. Missing axes are normalized to
  zero for chart overlays.
- Candidate ids that do not belong to the active organization return 404 in
  the batch radar endpoint, preventing cross-tenant existence leaks.

## Test Coverage

- `backend/src/jobs/jobs.service.spec.ts` covers org-scoped create/list/read,
  update, delete, public projection, leaderboard shaping, radar comparison, and
  tenant-mismatch behavior.
- `backend/src/sequential-interview/sequential-interview.service.spec.ts`
  covers configured stage subsets and job-driven pipeline creation.
- Full backend Jest suite and frontend build are expected to pass after this
  phase.
