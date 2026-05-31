# Calendar Sync

Recruiter scheduling now supports optional Google Calendar and Outlook Calendar sync. The existing ICS email invite remains the always-on fallback; connected calendars add event write/update/delete plus free/busy checks.

## Data Model

The additive migration `20260531120000_add_calendar_connections` adds:

- `CalendarProvider` enum: `GOOGLE`, `MICROSOFT`.
- `CalendarConnection`: org/user scoped OAuth token store with encrypted token payloads.
- `InterviewSchedule.calendarProvider` and `calendarEventId` for mirrored events.

Calendar OAuth tokens are encrypted with the existing AES-GCM credential cipher. Set `ATS_CREDENTIAL_KEY` before connecting calendars.

## API

Protected recruiter endpoints:

- `GET /recruiter/calendar/connect/:provider`
  - Returns a provider OAuth consent URL.
- `GET /recruiter/calendar/connections`
  - Returns connection status for Google and Microsoft. Tokens are never returned.
- `DELETE /recruiter/calendar/:provider`
  - Disconnects a provider for the active recruiter.
- `GET /recruiter/calendar/free-busy?from=&to=&provider=`
  - Reads busy slots from the connected calendar.

Public OAuth callback:

- `GET /recruiter/calendar/callback/:provider?code=&state=`
  - Validates signed state, exchanges the code, stores encrypted tokens, and redirects to `/recruiter/settings?calendar=connected`.

## Scheduling Integration

`InterviewScheduleService` mirrors events when the acting recruiter has a calendar connection:

- Create/reschedule: upsert a calendar event and store provider/event id.
- Cancel: delete the existing calendar event when possible.
- Email: still sends the ICS attachment for every save/cancel, even when provider sync fails.

Provider failures are logged as warnings and do not block the recruiter flow.

## Frontend

Recruiter settings include a Calendar connections panel for Google and Outlook. Candidate schedule cards include a "Check availability" action that reads free/busy for the selected time window.

## Environment

Required only for provider sync:

- `CALENDAR_OAUTH_REDIRECT_BASE`
- `CALENDAR_STATE_SECRET`
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `MICROSOFT_OAUTH_CLIENT_ID`
- `MICROSOFT_OAUTH_CLIENT_SECRET`
- `MICROSOFT_OAUTH_TENANT`

When these values are missing, scheduling remains usable through ICS email invites.
