# Candidate Insights Module

## Purpose

`CandidateInsightsModule` turns the platform's existing interview, scorecard,
profile, CV analysis, and global report data into candidate-facing coaching
surfaces. It is intentionally deterministic in this first version: it does not
call an LLM, create new database tables, or expose public candidate data without
an explicit publish-consent model.

The module powers these feature tracks:

- Interview calibration mode: recommended category, discipline,
  specialization, difficulty, and copy for the pre-interview setup flow.
- Personal learning plan: a 7-day improvement sprint generated from one
  evaluated interview.
- Public candidate profile preview: a sanitized portfolio/report payload that
  can later become a shareable profile after consent and token support exist.
- Interview replay intelligence: moments, delivery notes, and retry prompts for
  the replay page.
- Benchmarking: candidate scores compared with the current matching
  category/difficulty cohort.
- Progress dashboard: a chronological score timeline, a first/latest/best/average
  roll-up with trend direction, and a per-category breakdown across every
  evaluated interview.
- Skill-gap tracker: per-axis skill ratings aggregated across all sessions,
  bucketed into focus/developing/strong, weakest first, with a learning-plan
  deep link (`focusInterviewId`).
- Next practice loop: combines progress trend and skill-gap data into
  weak-skill drills, a one-week roadmap, and a recommended repeat interview.

## API Surface

All routes are protected by `ClerkAuthGuard` and use the authenticated Clerk
subject as the candidate id.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/candidate-insights/calibration` | Returns defaults, option metadata, and rationale for interview setup. |
| `GET` | `/candidate-insights/interviews/:id/learning-plan` | Returns a 7-day plan for an owned evaluated interview. |
| `GET` | `/candidate-insights/benchmarks` | Returns cohort metrics and percentile-style comparisons. |
| `GET` | `/candidate-insights/portfolio` | Returns authenticated portfolio preview data. |
| `GET` | `/candidate-insights/interviews/:id/replay-insights` | Returns replay moments and practice prompts for one owned interview. |
| `GET` | `/candidate-insights/progress` | Returns the score timeline, roll-up summary, and per-category breakdown. |
| `GET` | `/candidate-insights/skill-gaps` | Returns weakest-first skill gaps, strengths, and a learning-plan deep link. |
| `GET` | `/candidate-insights/learning-loop` | Returns weak-skill drills, weekly roadmap, and a retry recommendation. |

## Data Flow

Calibration reads the candidate profile plus the five most recent evaluated
interviews. It infers a default discipline and specialization from the tech
stack, then suggests difficulty from recent average score or profile seniority.

Learning plans read a single owned interview with its `InterviewEvaluation`.
The service combines weak question feedback, lowest skill ratings, CV
discrepancies, hidden strengths, and delivery notes into a 7-day coaching plan.

Benchmarking reads the candidate's completed evaluated interviews, selects the
latest interview's category and difficulty as the cohort key, then compares the
candidate's average CV, interview, and overall scores to all completed evaluated
interviews in that cohort.

Portfolio preview reads the candidate profile with projects, latest CV analysis,
and global report. The response excludes raw CV text, email, transcript data,
and any public URL because sharing consent is not yet modeled.

Replay intelligence reads one owned evaluated interview. It maps per-question
feedback into replay moments and builds practice prompts from the same source,
with delivery notes passed through from evaluation metrics.

Progress reads every completed evaluated interview ordered oldest-first. Each
becomes a timeline point (CV / interview / overall / delivery scores). The
summary computes total, average, best, first, and latest overall plus a signed
`trend` and `trendDirection` (`up` / `down` / `flat`). Categories aggregate the
overall score per `InterviewCategory`. An empty history returns
`{ timeline: [], summary: null, categories: [] }`.

Skill gaps aggregate the per-axis `skillRatings` JSON we persist on each voice
evaluation, keyed by `category::skill` so the same axis name in two categories
stays distinct. Each axis carries an average score, latest score, session count,
and a `trend` (latest minus earliest). Axes are bucketed by two thresholds —
focus (`< 65`), developing (`< 80`), strong (`>= 80`). `gaps` are the non-strong
axes weakest-first (capped at 8); `strengths` are strong axes (capped at 8).
`focusInterviewId` is the most recent evaluated interview so the UI can deep-link
"build a learning plan" straight from a gap. Coding `skillRatings` (nested inside
the code-review JSON) are deliberately excluded in v1 for simplicity.

The learning loop reuses progress + skill gaps rather than introducing another
storage model. With no evaluated interview it returns starter drills and a
baseline technical-interview recommendation. Once scorecards exist, it converts
the weakest tracked axes into practice drills, chooses the repeat category from
the primary gap, raises difficulty after high-scoring sessions, and emits a
five-step weekly roadmap.

## Design Constraints

- No schema migration in v1. The module derives value from already persisted
  scorecard/profile data.
- No public unauthenticated candidate route in v1. Public profile publishing
  needs explicit consent, revocation, and share-token semantics.
- No LLM dependency in request paths. These endpoints should stay fast,
  predictable, and cheap.
- DTOs are response-only today, so they use Swagger decorators for API docs but
  do not require `class-validator` input decorators.
- Ownership checks happen before per-interview insight generation. A candidate
  can only read learning plans or replay intelligence for their own interviews.

## Test Coverage

`backend/src/candidate-insights/candidate-insights.service.spec.ts` covers:

- calibration defaults and missing-user handling;
- learning-plan generation and ownership rejection;
- benchmark unlock state and cohort comparison;
- portfolio preview shaping;
- replay moment and prompt generation;
- progress empty state, timeline ordering, summary trend, and category roll-up;
- skill-gap empty state, focus/strength bucketing, and cross-session averaging.
- learning-loop starter state, focused drill generation, retry recommendation,
  and difficulty raising after high-scoring sessions.

The frontend typed clients live in `frontend/lib/api.ts` and are covered in
`frontend/__tests__/lib/api.test.ts`.

## Frontend Consumption

- `/dashboard` reads `/candidate-insights/benchmarks` and shows the candidate's
  current overall benchmark percentile when a cohort exists.
- `/interview/[id]/results` reads the learning-plan endpoint after the
  scorecard loads and displays the 7-day plan below question coaching.
- `/interview/[id]/replay` reads replay intelligence alongside the transcript
  and evaluation, then shows the top review moment and next practice prompt.
- `/growth` reads `/candidate-insights/progress`,
  `/candidate-insights/skill-gaps`, and `/candidate-insights/learning-loop` to
  render the candidate growth dashboard: next practice loop, progress summary,
  score timeline, per-category breakdown, and the skill-gap tracker with a
  "build a learning plan" deep link. An empty history shows a "start an
  interview" call to action. The page is reachable from the candidate sidebar
  ("Growth", `TrendingUp` icon).
