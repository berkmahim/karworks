# Recruiter Interview Scheduling

## Purpose

Recruiter scheduling lets a hiring team set a concrete interview appointment for
a candidate and send a portable calendar invite. The v1 scope is intentionally
simple: set a time, send an ICS attachment, reschedule, and cancel. Availability
search, conflict detection, and calendar-provider two-way sync are out of scope.

## Data Shape

### `InterviewSchedule`

| Field | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `clerkOrgId` | string | Tenant key, session-derived |
| `sequentialInterviewId` | uuid? | Candidate pipeline, optional because appointments can be created before a candidate starts |
| `jobId` | uuid? | Optional posting context |
| `candidateEmail` | string | Recipient for the calendar invite |
| `scheduledStart` / `scheduledEnd` | DateTime | Stored in UTC |
| `durationMinutes` | int | 15–480 |
| `timezone` | string | IANA timezone used for display copy |
| `status` | `InterviewScheduleStatus` | `SCHEDULED`, `RESCHEDULED`, `CANCELLED`, `COMPLETED` |
| `sequence` | int | ICS sequence, incremented on reschedule/cancel |
| `location` / `meetingUrl` | string? | Human location or meeting link |
| `createdByUserId` / `updatedByUserId` | string | Session-derived attribution |
| `createdAt` / `updatedAt` | DateTime | Standard timestamps |

Migration: `20260530100000_add_interview_schedules` adds the enum, table,
foreign keys, and indexes on `[clerkOrgId, scheduledStart]`,
`[clerkOrgId, sequentialInterviewId]`, and `[clerkOrgId, jobId]`.

## API

All routes are under `InterviewScheduleController` (`/recruiter/schedules`) and
guarded by `ClerkAuthGuard` + `RecruiterGuard`.

| Method | Path | Body / Query | Returns |
| --- | --- | --- | --- |
| POST | `/` | `CreateInterviewScheduleDto` | `InterviewScheduleResponseDto` |
| GET | `/` | `jobId?`, `sequentialInterviewId?`, `candidateEmail?`, `status?` | `InterviewScheduleResponseDto[]` |
| GET | `/:id` | - | `InterviewScheduleResponseDto` |
| PATCH | `/:id` | `RescheduleInterviewScheduleDto` | `InterviewScheduleResponseDto` |
| POST | `/:id/cancel` | - | `InterviewScheduleResponseDto` |

Cross-tenant schedule, job, or candidate-flow ids return 404. The backend never
accepts `clerkOrgId` or actor ids from the request body.

## Calendar Invites

`InterviewScheduleService.buildIcs()` produces a small RFC-5545 `VCALENDAR`
payload:

- `METHOD:REQUEST` for create/reschedule.
- `METHOD:CANCEL` and `STATUS:CANCELLED` for cancellation.
- Stable `UID` of `${schedule.id}@karworks.ai`.
- UTC `DTSTART`/`DTEND`.
- `SEQUENCE` increments on reschedule/cancel.
- `ORGANIZER` is derived from `EMAIL_FROM`.
- `ATTENDEE` is the candidate email.

The ICS is attached as `karworks-interview.ics` via `EmailService.send`.
`EmailService` now supports optional plain-text attachments for both Resend and
SMTP while preserving the existing no-op behavior when no provider is
configured.

## Frontend

The recruiter candidate detail page now includes `CandidateSchedulePanel`.
Recruiters can:

- Create the first appointment for a candidate.
- Reschedule the current active appointment.
- Cancel the appointment.
- Enter date/time, duration, timezone, location, and meeting URL.

Saving sends the candidate a calendar email immediately. The list is still
candidate-detail scoped in v1; a full recruiter calendar view can be added later
using the same `/recruiter/schedules` list endpoint.

## Tests

Coverage added:

- `interview-schedule.service.spec.ts`: create, cross-tenant 404, filtered list,
  reschedule sequence increment, cancel with `METHOD:CANCEL`, and ICS escaping.
- `email.service.spec.ts`: Resend and SMTP attachment passthrough.
- `frontend/__tests__/lib/api.test.ts`: list/create/reschedule/cancel clients.

## Future Use

- Add reminder emails 24 hours before scheduled interviews.
- Add Google/Outlook "add to calendar" links alongside the ICS attachment.
- Add a recruiter calendar/list page under `/recruiter/schedules`.
- Add availability windows and conflict detection if customers need calendar
  sync rather than manual scheduling.
