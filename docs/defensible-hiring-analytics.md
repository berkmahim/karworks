# Defensible-Hiring Analytics

Org-scoped recruiter analytics that answer one question a hiring audit asks:
**did the decisions track the evidence?** It turns the regulatory burden around
AI-assisted hiring (EU AI Act, NYC LL144) into a recruiter-facing feature.

This is distinct from the existing recruiter analytics dashboard
(`/recruiter/analytics/summary` — funnel, score buckets, weekly activity). It
focuses entirely on the *decision ↔ score* relationship.

## What it computes

All inputs reuse the same org-scoped candidate shaping the leaderboard uses, so
the scores match exactly what recruiters see on the candidates page.

- **Decision groups** — every candidate run is bucketed by pipeline status:
  `advanced` (ADVANCED + HIRED), `rejected` (REJECTED), `pending`
  (NEW + SHORTLISTED).
- **Score stats per group** — count, scored count, mean, median, min, max.
- **Separation** — `median(advanced) − median(rejected)`, with a label:
  `strong` (≥15), `moderate` (5–15), `weak` (0–5), `inverted` (<0, a red flag),
  or `insufficient` (fewer than two scored candidates on a side). This is the
  headline "decisions track the evidence" signal.
- **Coverage** — share of terminal decisions that were backed by an interview
  score. A decision made with no score is the hardest to defend.
- **Inversions** — the specific decisions that contradict the scores, each of
  which should carry a documented human rationale:
  - `rejected-high`: a rejected candidate scored at/above the advanced median.
  - `advanced-low`: an advanced candidate scored at/below the rejected median.
  Only computed when both medians exist, so one outlier can't fabricate a
  contradiction.

## Architecture

| Layer | File | Notes |
| --- | --- | --- |
| Pure stats | `backend/src/jobs/hiring-defensibility.ts` | No Prisma/Nest — fully unit-tested in `hiring-defensibility.spec.ts`. Kept out of the `jobs.service` god-file. |
| Service | `JobsService.getHiringDefensibility(clerkOrgId, jobId?)` | Org-scoped fetch + reuse of `shapeCandidateRows`; delegates math to the pure module; re-attaches candidate identity to each inversion. |
| API | `GET /recruiter/analytics/hiring-defensibility?jobId=` | On `RecruiterAnalyticsController`, behind `ClerkAuthGuard + RecruiterGuard`. |
| Frontend | `app/recruiter/analytics/page.tsx` + `components/recruiter/hiring-defensibility-view.tsx` | Server-fetches org-wide + the job list; the client view re-fetches per-job via a native `<select>`. New `nav.analytics` item (EN/TR). |

## Tenancy

Every path is org-scoped via `req.auth.orgId` → `clerkOrgId`. There is no way to
read another organization's hiring data; a `jobId` from another org simply
returns no rows (the flow query is `{ clerkOrgId, jobId }`).

## Verification

`hiring-defensibility.spec.ts` covers grouping, median (odd/even/empty,
non-mutating), unscored groups, strong separation, an inverted decision with
its flagged inversion, the insufficient-data guard, and the coverage gap.
Backend 58 suites / 540 tests; frontend builds clean, stray-space scanner 0,
lint clean. The page itself is Clerk-auth + org gated.
