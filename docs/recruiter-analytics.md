# Recruiter Analytics

## Purpose

Enterprise recruiters need visibility into whether a hiring funnel is healthy,
not just a list of candidates. The recruiter analytics summary gives the
dashboard org-scoped metrics for job health, candidate completion, score
distribution, stage completion, and pipeline status.

## API

`GET /recruiter/analytics/summary`

Guards:

- `ClerkAuthGuard`
- `RecruiterGuard`

Tenant boundary:

- The active Clerk organization id from the session token is the only tenant
  key used by the service.
- The client never sends `clerkOrgId`.

Response groups:

- job health: total, active, expired
- candidate funnel: total, completed, completion rate
- score quality: average score and bucket counts
- pipeline governance: `NEW`, `SHORTLISTED`, `ADVANCED`, `REJECTED`, `HIRED`
- stage health: total/completed/average by HR, Technical, Live Coding

## Implementation Notes

`JobsService.getRecruiterAnalytics()` reuses the same row-shaping logic as the
recruiter leaderboard so score calculations stay consistent across the product.
Live-coding scores are still resolved from final coding submissions, while HR
and Technical stages use `InterviewEvaluation.overallScore`.

The frontend dashboard reads the summary through `fetchRecruiterAnalytics()`
and renders the metrics as compact enterprise dashboard panels.
