# ATS Application Workflow

## Purpose

The application workflow turns a job posting into a structured, versioned
candidate process. It sits beside the interview engine: interviews produce
evidence, while applications own stages, assignments, reviewer decisions,
candidate-visible progress, internal notes, and product activity history.

## Data Model

### Workflow versioning

`ApplicationWorkflowVersion` is immutable. A recruiter can create a new active
workflow version for a job, but existing `JobApplication` rows keep their
original `workflowVersionId` and stage instances. This prevents active
applications from changing when a recruiter edits, deletes, or reorders future
stage definitions.

`ApplicationStageDefinition` belongs to a workflow version and stores the
authoring-time stage contract: kind, name, order, unlock mode, progression
trigger, reviewer assignment, optional assignment template, and optional
scorecard template.

### Application instances

`JobApplication` is the candidate's process instance. It records the job,
workflow version, candidate email/id, source (`PUBLIC_JOB_PAGE`,
`RECRUITER_CREATED`, `REFERRAL`, `IMPORTED`, `EXTERNAL`), status, active flag,
and an application-time candidate profile snapshot.

`ApplicationStageInstance` copies stage-definition fields onto the application.
These stage instances are what the candidate and recruiter interact with.

The database includes a partial unique index:

```sql
CREATE UNIQUE INDEX "JobApplication_active_candidate_job_idx"
ON "JobApplication"("jobId", "candidateEmail")
WHERE "active" = true;
```

The service also normalizes candidate emails to lowercase before creation.

### Assignments and reviews

`ApplicationAssignment` stores recruiter-created homework/case studies with a
UTC deadline, accepted submission mode (`FILE_ONLY`, `LINK_ONLY`,
`FILE_OR_LINK`), allowed extensions, file-size limit, revision policy, and
reviewer assignment.

`ApplicationAssignmentSubmission` is append-only. A revised submission creates a
new attempt; previous attempts are never overwritten.

`ApplicationAssignmentReview` stores reviewer-only scorecards, internal notes,
and optional candidate-visible feedback. Candidate-visible feedback is separate
from internal recruiter notes and audit metadata.

`ApplicationDeadlineExtension` records old deadline, new deadline, actor, reason,
and timestamp for every extension.

### Activity vs audit

`ApplicationActivity` is the product timeline shown in the application context:
stage opened, assignment submitted, deadline extended, status changed, etc.

`AuditLog` remains the internal security/compliance log. Recruiter actions that
change workflow/application state also write audit records, but candidate UI
does not read from `AuditLog`.

## API

Candidate routes are under `/applications` and use `ClerkAuthGuard`.

| Method | Path                                                  | Purpose                                            |
| ------ | ----------------------------------------------------- | -------------------------------------------------- |
| POST   | `/applications/jobs/:jobId`                           | Apply to a job and instantiate the active workflow |
| GET    | `/applications`                                       | List the caller's applications                     |
| GET    | `/applications/:id`                                   | Read one candidate-visible application timeline    |
| POST   | `/applications/:id/withdraw`                          | Withdraw; application becomes candidate read-only  |
| POST   | `/applications/assignments/:assignmentId/submissions` | Submit a link/file attempt                         |

Recruiter routes are under `/recruiter/applications` and use
`ClerkAuthGuard + RecruiterGuard`.

| Method | Path                                                          | Purpose                                                                 |
| ------ | ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| GET    | `/jobs/:jobId/workflow-version`                               | Read the active workflow version for job edit forms                     |
| POST   | `/jobs/:jobId/workflow-versions`                              | Create a new active immutable workflow version                          |
| POST   | `/`                                                           | Manually create an application for sourced/referral/imported candidates |
| GET    | `/`                                                           | Paginated, filtered, searchable application list                        |
| GET    | `/:id`                                                        | Read one recruiter-visible application                                  |
| PATCH  | `/:id/status`                                                 | Move an application to a new status                                     |
| POST   | `/:id/stages/:stageId/assignments`                            | Add homework/case study                                                 |
| POST   | `/:id/stages/:stageId/notes`                                  | Add internal stage note/scorecard                                       |
| PATCH  | `/assignments/:assignmentId/deadline`                         | Extend deadline with an audit trail                                     |
| POST   | `/assignments/:assignmentId/submissions/:submissionId/review` | Review a submission                                                     |
| GET    | `/submissions/:submissionId/file`                             | Resolve an auth-gated storage URL                                       |

## Workflow Rules

- Duplicate active applications are blocked by service logic and a database
  partial unique index.
- Candidate-created applications snapshot the candidate profile at application
  time.
- Recruiter-created applications can start from an email only. If a platform
  user exists for that email, the application links to that user.
- Withdrawn applications set `active=false` and remain visible to recruiters.
- Stage definitions are versioned; active applications are not mutated by future
  workflow edits.
- Reviewer assignment is enforced for assignment reviews when an assignment has
  a `reviewerUserId`.
- Candidate-visible feedback is explicitly opt-in per review.
- Idempotency keys are scoped to the actor and operation target.

## Deadline States

The backend computes deadline state for each assignment response:

| State       | Meaning                                            |
| ----------- | -------------------------------------------------- |
| `OPEN`      | Deadline is in the future and no submission exists |
| `DUE_SOON`  | Deadline is within 48 hours                        |
| `OVERDUE`   | Deadline has passed and no submission exists       |
| `EXTENDED`  | Deadline was extended and no submission exists     |
| `SUBMITTED` | At least one submission attempt exists             |
| `CLOSED`    | Reserved for future hard-closed assignment state   |

The service blocks candidate submissions after `deadlineAt` passes unless the
recruiter extends the deadline.

## File Handling

Assignment files go through the existing `StorageModule` abstraction. Before a
file is stored, the application service validates:

- submitted file is allowed by the assignment's submission mode;
- file size is under `maxFileSizeBytes`;
- extension is in `allowedExtensions`;
- MIME type is present and not generic `application/octet-stream`.

The schema includes `malwareScanStatus` so production deployments can attach a
malware-scanning hook later without changing the contract. The current local
provider marks submissions as `NOT_REQUIRED`.

## Tests

`applications.service.spec.ts` covers:

- immutable workflow version creation and previous-version deactivation;
- active workflow loading for recruiter edit forms;
- duplicate active application prevention;
- default workflow stage materialization from a job's interview stages;
- deadline-passed submission blocking;
- reviewer-specific review permissions;
- cross-tenant 404 behavior.

## Frontend Surfaces

The recruiter job form now includes an application workflow builder. While
creating or editing a job, recruiters can configure ordered stages, stage type,
unlock behavior, progression rule, optional reviewer assignment, candidate-facing
stage description, and automatic assignment templates with deadline offsets,
submission mode, allowed file extensions, max file size, and revision policy.
Saving the form creates a new immutable workflow version for the job.

The candidate jobs page now creates a structured `JobApplication` from public or
invited roles and routes the candidate to `/applications/:id`. The candidate
application workspace supports withdrawal, stage timeline review, assignment
requirements, immutable submission history, and link/file submission.

The recruiter application workspace supports manual sourced/referral/imported
application creation, application status changes, stage internal notes,
ad-hoc assignment creation, deadline extension, auth-gated file download, and
submission review with separate internal notes and candidate-visible feedback.

Future UI depth:

- richer structured scorecard authoring per stage and assignment;
- bulk application operations for high-volume recruiters;
- stage kanban board over the same application endpoints.
