# Email Notifications and Piston Runtime Safety

## EmailService

`backend/src/email/email.service.ts` is the transactional email boundary.
It is intentionally safe by default:

- If `RESEND_API_KEY` is missing, email is a logged no-op so local development,
  CI, and previews do not fail product flows.
- If `RESEND_API_KEY` is present, the service sends through Resend's HTTP API
  using `fetch`.
- `EMAIL_FROM` controls the sender identity. When unset, the service uses the
  Karworks notification default.
- `SMTP_URL` is recognized only to surface an operator warning; SMTP transport
  is not implemented in this build.

## Completion Notifications

`SequentialInterviewService` sends a recruiter notification when a job-linked
sequential interview first transitions to `COMPLETED`. The trigger is tied to
the state transition, not every read, so repeated scorecard refreshes do not
send duplicate emails.

The email includes the job title, candidate email, target role when available,
and the sequential pipeline id. If delivery fails, the failure is logged and
the candidate/recruiter flow continues.

## Expiration Sweep

`JobExpirationEmailService` runs daily at 08:00 through `@nestjs/schedule`.
The scheduler queries active postings whose `expiresAt` falls between the last
24 hours and the next 24 hours, then emails the posting creator:

- `Job expires soon: ...` for postings expiring in the next 24 hours.
- `Job expired: ...` for postings that expired within the previous 24 hours.

Expiration enforcement itself is still lazy and lives in the job read/start
gates. The scheduler is communication only.

## Piston Runtime Safety

`ExecutorService` now checks `GET /api/v2/runtimes` before execution when the
endpoint is reachable. If the configured `language@version` pair is missing,
the executor fails before submitting code and returns an operator-focused
configuration error.

If `/runtimes` is unavailable or malformed, the executor logs a warning and
continues to `/execute`; this keeps older/local Piston deployments working
while still providing a strict gate when runtime metadata is available.
