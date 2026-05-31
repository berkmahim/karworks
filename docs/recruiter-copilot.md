# Recruiter Copilot

Recruiter Copilot is an advisory layer for recruiter review. It summarizes candidate scorecards and ranks candidates within a job posting using already persisted interview evidence. It never changes pipeline status, never sends communications, and must not be treated as an automated hiring decision.

## Data Model

`SequentialInterview` includes two additive cache fields:

- `copilotSummary Json?`
- `copilotSummaryAt DateTime?`

Only per-candidate summaries are cached because they are revisited often. Job shortlists are generated on demand from the current leaderboard so pipeline changes and new candidates are reflected immediately.

## Backend API

- `GET /recruiter/candidates/:id/copilot?regenerate=true`
  - Guarded by `ClerkAuthGuard + RecruiterGuard`.
  - Uses `JobsService.getCandidateDetail()` for org-scoped 404 behavior.
  - Returns summary, strengths, risks, recommendation, fallback flag, and timestamp.
  - Persists the summary to `SequentialInterview`.
  - Audits `copilot.candidate.summarize`.

- `GET /jobs/:id/shortlist?limit=10`
  - Guarded by `ClerkAuthGuard + RecruiterGuard`.
  - Validates the job belongs to the active org.
  - Uses the existing org-scoped recruiter leaderboard.
  - Returns ranked candidates with rationale.
  - Audits `copilot.job.shortlist`.

## LLM Behavior

`RecruiterCopilotService` follows the same Gemini pattern as the coding review pipeline: low temperature, JSON output, and prompt-injection fencing for scorecard data. If Gemini is unconfigured, unavailable, or returns malformed JSON, the service falls back to deterministic scorecard summaries and score-ordered shortlist ranking.

Fallbacks are deliberately honest:

- Candidate summaries cite completed stage count and average score.
- Risks include captured cons and incomplete stages.
- Shortlists rank by score and call out incomplete pipelines.

## Frontend

Candidate detail pages render a Copilot card above scheduling and collaboration. Recruiters can generate or regenerate the cached reviewer brief.

Job detail pages render a Top-candidate shortlist card. The action fetches the current shortlist on demand and links each ranked row to the candidate scorecard.

Both surfaces label the output as decision support and keep recruiter action manual.

## Tests

Backend unit coverage verifies cached reads, deterministic candidate fallback, Gemini JSON parsing, score-ordered shortlist fallback, malformed shortlist filtering, persistence, and audit calls. Frontend API tests cover the candidate-summary and job-shortlist clients.
