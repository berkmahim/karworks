# Job Expiration

## Purpose

Recruiter job postings can now expire without a background job mutating their
status. The database keeps `status` as the recruiter-controlled lifecycle
(`ACTIVE`, `CLOSED`, `DRAFT`) and stores `expiresAt` as an optional timestamp.
`expiresAt = null` means the posting never expires.

## Open-State Contract

Backend code must use `isJobOpen(job)` from
`backend/src/jobs/job-expiration.ts` instead of checking `job.status ===
'ACTIVE'` directly when deciding whether a candidate can start a magic-link
pipeline. A posting is effectively open only when:

1. `status === 'ACTIVE'`
2. `expiresAt` is unset or in the future

The public job endpoint returns both `open` and `isExpired` so the magic-link
landing page can show an expired/closed state before sign-in.

## Recruiter UX

Recruiters can choose a preset expiry duration, a custom date, or no expiry
when creating/editing a posting. The row action menu includes "Extend 30 days",
which also reactivates the posting if it had expired or been closed.
