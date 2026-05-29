# Recruiter Job Templates & Question Bank

## Purpose

Two org-scoped libraries that stop recruiters authoring a pipeline from a blank
page:

- **Job templates** — reusable posting blueprints. A recruiter saves the
  defaults they keep retyping (seniority, stages, JD, track hints, coding
  language, spoken language, and an optional scorecard rubric) and merges them
  into the create-job form with one click.
- **Question bank** — a library of reusable interview prompts, tagged and
  categorized by stage, with internal reviewer notes that are never shown to
  candidates.

Both are tenant-isolated: every read and write filters on the caller's Clerk
org, so one company can never see or mutate another's library. Neither holds
candidate data, so both live under `RecruiterGuard` (no `OrgAdminGuard`).

## Data Shape

### `JobTemplate`

| Field               | Type                   | Notes                                        |
| ------------------- | ---------------------- | -------------------------------------------- |
| `id`                | uuid                   |                                              |
| `clerkOrgId`        | string                 | tenant key, never accepted from the body     |
| `createdByUserId`   | string                 | session-derived                              |
| `name`              | string (required)      | recruiter-facing label, the only required field |
| `title`             | string?                | default job title                            |
| `description`       | text?                  | default JD                                   |
| `seniority`         | `InterviewDifficulty?` |                                              |
| `stages`            | `InterviewCategory[]`  | subset of `{ HR, TECHNICAL, LIVE_CODING }`   |
| `discipline`        | `Discipline?`          | technical-track hint                         |
| `specialization`    | `Specialization?`      | technical-track hint                         |
| `codingLanguage`    | string?                | default editor language for LIVE_CODING      |
| `language`          | string?                | default spoken language for voice stages     |
| `scorecardTemplate` | JSON?                  | reuses `ScorecardTemplateDto`                |
| `createdAt`/`updatedAt` | DateTime           |                                              |

Indexed on `[clerkOrgId, updatedAt]` for the newest-first list.

### `QuestionBankItem`

| Field             | Type                   | Notes                                  |
| ----------------- | ---------------------- | -------------------------------------- |
| `id`              | uuid                   |                                        |
| `clerkOrgId`      | string                 | tenant key                             |
| `createdByUserId` | string                 | session-derived                        |
| `prompt`          | text (required)        | 4–2000 chars                           |
| `category`        | `InterviewCategory`    | which stage the prompt belongs to      |
| `difficulty`      | `InterviewDifficulty?` | optional seniority bar                 |
| `tags`            | string[]               | trimmed, de-duped, max 20, ≤40 chars each |
| `notes`           | text?                  | internal reviewer guidance, never candidate-facing |
| `createdAt`/`updatedAt` | DateTime           |                                        |

Indexed on `[clerkOrgId, category]` for the stage filter.

Migration: `20260529140000_add_job_templates_and_question_bank` — additive only
(two new tables + indexes, reusing existing enums).

## API

All routes are org-scoped and guarded by `ClerkAuthGuard` + `RecruiterGuard`.

### Job templates — `JobTemplatesController` (`/recruiter/job-templates`)

| Method | Path   | Body / Query                | Returns                  |
| ------ | ------ | --------------------------- | ------------------------ |
| POST   | `/`    | `CreateJobTemplateDto`      | `JobTemplateResponseDto` |
| GET    | `/`    | —                           | `JobTemplateResponseDto[]` (newest-first) |
| GET    | `/:id` | —                           | `JobTemplateResponseDto` |
| PATCH  | `/:id` | `UpdateJobTemplateDto`      | `JobTemplateResponseDto` |
| DELETE | `/:id` | —                           | 204                      |

### Question bank — `QuestionBankController` (`/recruiter/question-bank`)

| Method | Path   | Body / Query                 | Returns                       |
| ------ | ------ | ---------------------------- | ----------------------------- |
| POST   | `/`    | `CreateQuestionBankItemDto`  | `QuestionBankItemResponseDto` |
| GET    | `/`    | `QuestionBankQueryDto` (`category?`, `search?`) | `QuestionBankItemResponseDto[]` |
| PATCH  | `/:id` | `UpdateQuestionBankItemDto`  | `QuestionBankItemResponseDto` |
| DELETE | `/:id` | —                            | 204                           |

`search` is a case-insensitive substring match on `prompt`
(`{ contains, mode: 'insensitive' }`).

## Service Logic

`JobTemplatesService` and `QuestionBankService` follow the same tenant pattern
as the rest of the jobs module:

- A private `getOwnedOrThrow(id, clerkOrgId)` resolves a row via
  `findFirst({ where: { id, clerkOrgId } })`. A row owned by another org is a
  **404, never a 403** — we don't confirm cross-tenant existence.
- All writes are audited fire-and-forget via `AuditService.record` with actions
  `job.template.{create,update,delete}` and
  `question.bank.{create,update,delete}`.
- `scorecardTemplate` JSON is written with `Prisma.InputJsonValue`, and `null`
  clears it via `Prisma.JsonNull`.
- The question bank normalizes tags (`trim`, drop empties, de-dupe via a `Set`)
  before persisting.
- On PATCH, only provided keys are written; a `null` value clears a nullable
  field while an omitted key leaves it untouched.

Both services have full `.spec.ts` coverage (create/list/update/delete + the
cross-tenant 404 path) using `jest-mock-extended` deep Prisma mocks and a
shallow `AuditService` mock.

## Frontend

### Management surface — `/recruiter/templates`

A server component (`app/recruiter/templates/page.tsx`) loads both org-scoped
lists and hands them to the client `TemplatesManager`
(`components/recruiter/templates-manager.tsx`). The manager has two tabs:

- **Job templates** — list with create/edit dialogs and inline (two-step)
  delete. The dialog captures name, title, description, seniority, stages,
  spoken language, and — when the relevant stage is selected — coding language
  and the technical track (discipline + specialization). Editing a template
  omits the scorecard rubric, so a saved rubric is preserved across edits.
- **Question bank** — client-side stage filter + prompt search over the loaded
  list, with create/edit dialogs and inline delete. Tags are entered as a
  comma-separated string and previewed as chips before saving.

All writes go through server actions in `app/actions/templates.ts`, which read
the Clerk token server-side and re-validate `/recruiter/templates`.

A **Templates** link was added to the recruiter top-nav.

### Apply-a-template — `JobForm`

`JobForm` (`components/recruiter/job-form.tsx`) takes an optional
`templates` prop (create mode only). When present, a "Start from a template"
picker renders above the form; selecting a template merges its non-empty
defaults into the form state (title, description, seniority, stages, languages,
track hints, and the full scorecard rubric). Only non-empty template fields
overwrite current values, so picking a template never wipes something the
recruiter already typed. `app/recruiter/jobs/new/page.tsx` fetches the org's
templates and passes them in; the edit page does not.

### API client — `lib/api.ts`

Typed clients added: `fetchJobTemplates`, `fetchJobTemplate`,
`createJobTemplate`, `updateJobTemplate`, `deleteJobTemplate`,
`fetchQuestionBank`, `createQuestionBankItem`, `updateQuestionBankItem`,
`deleteQuestionBankItem` — with `JobTemplate`, `CreateJobTemplateInput`,
`UpdateJobTemplateInput`, `QuestionBankItem`, `CreateQuestionBankItemInput`,
`UpdateQuestionBankItemInput`, and `QuestionBankQuery` types. List fetchers
fail soft (return `[]`/`null`); mutators throw with the backend status + body.
Covered by `__tests__/lib/api.test.ts`.

## Future Use

- Pull question-bank items directly into a stage's question plan at interview
  generation time (today the bank is a reference library for interviewers).
- Surface "create template from this posting" on the job detail page.
- Share templates/questions across orgs in an enterprise group.
