# AI Usage and English Proficiency Interview Categories

## Purpose

Karworks now supports two additional interview categories alongside Technical,
HR, Live Coding, and the legacy Architecture category:

- **AI Usage** evaluates how a candidate uses AI tools as an engineering
  collaborator. It is a typed scenario assessment focused on problem framing,
  context quality, prompt clarity, iteration, output validation, and final
  ownership.
- **English Proficiency** evaluates professional technical English. The flow is
  deliberately two-step: candidates first complete a spoken live assessment,
  then complete deterministic MCQs. The final evaluator receives both the spoken
  transcript and MCQ evidence so spoken clarity, fluency, comprehension, and
  written accuracy are scored coherently.

Both categories are first-class `InterviewCategory` enum values and can be used
as standalone candidate practice sessions or as recruiter-configured job
pipeline stages.

## Backend Contract

### Schema

Migration `20260614170000_add_ai_usage_and_english_categories` adds:

- `InterviewCategory.AI_USAGE`
- `InterviewCategory.ENGLISH_PROFICIENCY`
- `Interview.aiUsageSubmission Json?`
- `Interview.englishMcqAttempt Json?`
- `InterviewEvaluation.proficiencyLevel String?`
- `SequentialInterview.aiUsageInterviewId`
- `SequentialInterview.englishInterviewId`
- `AiUsageScenario` for curated or org-authored AI-usage scenarios
- `EnglishMcqQuestion` for curated or org-authored English MCQs

The two content tables support global curated rows (`clerkOrgId = null`) and
org-authored rows (`clerkOrgId = active Clerk organization`,
`source = AUTHORED`). Curated rows are read-only through the recruiter surface.

### Candidate endpoints

All endpoints are `ClerkAuthGuard` protected and ownership-scoped:

| Method | Path                                | Purpose                                                                                                 |
| ------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `GET`  | `/interviews/:id/ai-usage/scenario` | Resolve the deterministic scenario for an `AI_USAGE` interview.                                         |
| `POST` | `/interviews/:id/ai-usage/submit`   | Persist typed responses and enqueue evaluation.                                                         |
| `GET`  | `/interviews/:id/english/questions` | Resolve the deterministic MCQ set for an `ENGLISH_PROFICIENCY` interview. Correct answers are withheld. |
| `POST` | `/interviews/:id/english/submit`    | Grade MCQs, persist evidence, and enqueue evaluation.                                                   |

Typed categories use the existing detached evaluation queue. The worker builds a
synthetic `ConversationSummary` from the persisted typed evidence, then uses the
same Gemini evaluator, scorecard persistence path, realtime status push, and
learning-plan/result-page polling flow as voice interviews.

For English proficiency, `POST /interviews/:id/evaluate` behaves differently
until MCQ evidence exists: it only stores the live provider `conversationId` and
returns `EvaluationStatus.NOT_STARTED`. `POST /interviews/:id/english/submit`
requires that stored spoken step, persists the MCQ attempt, and then queues the
combined evaluation. This protects the rubric from scoring spoken clarity or
fluency from MCQ-only data.

### Recruiter authoring endpoints

All authoring endpoints are `ClerkAuthGuard + RecruiterGuard` protected and
organization-scoped. Cross-tenant IDs return 404, not 403.

| Method   | Path                                                               | Purpose                                  |
| -------- | ------------------------------------------------------------------ | ---------------------------------------- |
| `GET`    | `/recruiter/assessment-content/ai-usage-scenarios`                 | List org-authored AI Usage scenarios.    |
| `POST`   | `/recruiter/assessment-content/ai-usage-scenarios`                 | Create an org-authored AI Usage scenario. |
| `PATCH`  | `/recruiter/assessment-content/ai-usage-scenarios/:id`             | Update an org-owned authored scenario.   |
| `DELETE` | `/recruiter/assessment-content/ai-usage-scenarios/:id`             | Delete an org-owned authored scenario.   |
| `GET`    | `/recruiter/assessment-content/english-mcq-questions`              | List org-authored English MCQs.          |
| `POST`   | `/recruiter/assessment-content/english-mcq-questions`              | Create an org-authored English MCQ.      |
| `PATCH`  | `/recruiter/assessment-content/english-mcq-questions/:id`          | Update an org-owned authored MCQ.        |
| `DELETE` | `/recruiter/assessment-content/english-mcq-questions/:id`          | Delete an org-owned authored MCQ.        |

`AssessmentContentService` enforces:

- `source = AUTHORED` on all created rows.
- Queries and mutations always include the caller's `clerkOrgId`.
- Curated/global rows are not editable via these routes.
- English `correctIndex` must point to an existing option before persistence.
- Writes emit audit events under `assessment.ai_usage.*` and
  `assessment.english_mcq.*`.

## Sequential and Recruiter Pipelines

Sequential stage order is:

1. HR
2. Technical
3. AI Usage
4. English Proficiency
5. Live Coding

Recruiter job postings and job templates can select any subset of these stages.
The backend stores the selected `InterviewCategory[]` on the posting/template,
orders it server-side, and creates only those child `Interview` rows. The
sequential response exposes keyed stage slots for `hr`, `technical`,
`ai_usage`, `english`, and `coding`.

## Frontend Surfaces

- `/start` and `/interview/new` include standalone AI Usage and English
  Proficiency category cards.
- `/interview/:id/ai-usage` renders the typed scenario workspace.
- `/interview/:id/english` renders the English MCQ workspace, but only after the
  spoken room has stored a conversation. Direct MCQ visits redirect back to the
  spoken room.
- `/interview/sequential/:id` routes AI Usage stages to the typed workspace and
  English stages to the spoken room first.
- Candidate dashboard resume links route unfinished typed sessions back to the
  correct workspace.
- Result pages show typed assessment evidence and, for English assessments,
  the CEFR-style `proficiencyLevel`.
- `/recruiter/templates` includes an **Assessments** tab where recruiters can
  create, edit, and delete org-owned AI Usage scenarios and English MCQs. These
  authored rows feed the same candidate selection logic as the curated catalog.

## Testing

Pure helper coverage lives in:

- `interviews/cefr-level.spec.ts`
- `interviews/typed-assessment.spec.ts`
- `jobs/assessment-content.service.spec.ts`
- `interviews/interviews.service.spec.ts` coverage for the English spoken-step
  gate

These tests cover CEFR threshold mapping, MCQ grading, stripping correct
answers from persisted question snapshots, missing-answer handling, and the
transcript-shaped evidence generated for the shared evaluator. Authoring tests
cover org scoping, authored-row filters, create/update/delete, audit events, and
English `correctIndex` validation.
