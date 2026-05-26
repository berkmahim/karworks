# Recruiter Communications and Compliance Controls

## Candidate Communication Center

Recruiter communications are stored in `RecruiterCommunication`, scoped by
`clerkOrgId`. Each record captures:

- target job or candidate pipeline,
- candidate email,
- communication type,
- subject/body,
- sending recruiter,
- sent timestamp.

The backend sends through `EmailService`, which is Resend-backed when
`RESEND_API_KEY` is configured and a no-op otherwise. Every send also records
an audit event.

Endpoints:

- `POST /recruiter/communications`
- `POST /recruiter/communications/bulk-invite`
- `GET /recruiter/communications/candidate/:id`

The job detail page includes a bulk-invite panel for pasting candidate emails
and sending the shared job interview link.

## Compliance Settings

`RecruiterOrgSettings` stores enterprise governance defaults by Clerk
organization:

- `retentionDays`
- `transcriptVisibility`
- `exportEnabled`
- `requireScorecard`

Endpoints:

- `GET /recruiter/settings`
- `PATCH /recruiter/settings` (org-admin only)

The recruiter settings page reads these values and displays the active policy.
Future enforcement should apply these controls to transcript visibility,
candidate deletion/retention sweeps, export authorization, and job creation
requirements.
