# Public and Private Job Postings

Karworks job postings now have two access modes:

- `PUBLIC`: listed in the signed-in candidate job browser at `/jobs` and
  startable by any authenticated candidate while the posting is open.
- `PRIVATE`: readable by direct magic link, but startable only by candidate
  accounts whose email appears in the posting's invitation allowlist.

Existing postings default to `PUBLIC` in the additive migration so current
magic links keep working during pre-launch.

## Data Model

`JobPosting` adds:

- `visibility JobVisibility @default(PUBLIC)`
- `companyName String?`
- `@@index([visibility, status])`

`JobInvitation` stores the private allowlist and candidate inbox state:

- `jobId`, `clerkOrgId`, lowercased `email`, `invitedByUserId`
- optional `candidateId` and `sequentialInterviewId`, linked once the invited
  candidate starts the interview
- `status`: `PENDING`, `ACCEPTED`, or `REVOKED`
- unique `(jobId, email)`

## Backend Routes

Public:

- `GET /public/jobs/:id`: direct magic-link card projection.
- `GET /public/jobs?search=&page=&pageSize=`: open public directory listing.

Recruiter:

- `POST /jobs/:id/invitations`: add or reopen private invitations.
- `GET /jobs/:id/invitations`: list allowlist entries for one posting.
- `DELETE /jobs/:id/invitations/:invitationId`: revoke an invitation.

Candidate:

- `GET /candidate/invitations`: private invitation inbox for the signed-in
  candidate, matched by the platform `User.email`.

## Application Gate

The start gate lives in `SequentialInterviewService.createFromJob()`, because
that is the point where a candidate-owned pipeline is created. It delegates to
`JobsService.assertJobApplicationAllowed()`:

- public job: open status/expiry is enough
- private job: the signed-in candidate's normalized email must have a
  non-revoked `JobInvitation`

After a private flow is created, the matching invitation is marked `ACCEPTED`
and linked to the `SequentialInterview`.

## Frontend

Candidate:

- `/jobs` is protected and appears in the candidate sidebar as Browse Jobs.
- The page has an invited-private section and an open-public section.
- Both link into the existing `/interview/sequential/setup?jobId=...` apply
  page.

Recruiter:

- The job form includes `Public` / `Private`, company name, and initial private
  invite emails.
- Public jobs keep the copy-link and bulk-invite path.
- Private job detail pages show an invitation allowlist panel with add/revoke
  actions and do not present copy-link as the primary sharing action.

## Notes

Private posting details remain readable to anyone with the unguessable link so
pre-auth candidates can understand what they were invited to. The protected
operation is creating the interview pipeline.
