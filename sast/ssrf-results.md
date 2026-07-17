# SSRF Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary
- Outbound call sites analyzed: 22
- Vulnerable: 0
- Likely Vulnerable: 0
- Needs Manual Review: 0
- Not Vulnerable: 22

**Verdict: No SSRF vulnerabilities found.** Every outbound network destination
in `backend/src` resolves to either a fully hardcoded host or an
environment-fixed base URL. Where user-supplied values (ElevenLabs `agentId` /
`conversationId`, calendar `eventId`/`calendarId`, Greenhouse candidate id)
reach a request URL, they land only in the **query string or a single path
segment of a fixed host** and are `encodeURIComponent`-escaped, so an attacker
cannot alter the scheme, host, or port. The `candidate-job-posts` module —
specifically flagged for review — does **not** perform any outbound fetch; it
only parses recruiter/candidate-pasted text (`dto.sourceText`) with deterministic
string logic (`candidate-job-posts.service.ts:83-198`). No webhook/callback URL,
ATS base URL, or calendar redirect is user-controllable.

---

## Findings

### [NOT VULNERABLE] Piston code-executor — /execute
- **File**: `backend/src/coding-interview/executor.service.ts` (lines 166-198, call at 172)
- **Endpoint / function**: `ExecutorService.execute()` → `runCode()`
- **Reason**: URL is `` `${baseUrl}/api/v2/execute` `` where `baseUrl = this.requireEnv('PISTON_BASE_URL')` (executor.service.ts:104). The base is read from a server environment variable; the path is a hardcoded literal. Candidate-supplied source code travels in the JSON **body** (`files[].content`), never in the URL. No user influence on host/scheme/port.

### [NOT VULNERABLE] Piston code-executor — /runtimes
- **File**: `backend/src/coding-interview/executor.service.ts` (lines 228-239, call at 231)
- **Endpoint / function**: `ExecutorService.loadRuntimeSet()`
- **Reason**: `` fetch(`${baseUrl}/api/v2/runtimes`) `` with the same env-fixed `PISTON_BASE_URL`. No user input reaches the destination.

### [NOT VULNERABLE] Greenhouse ATS — testConnection (GET /v1/users)
- **File**: `backend/src/ats/adapters/greenhouse.adapter.ts` (line 68)
- **Endpoint / function**: `GreenhouseAdapter.testConnection()`
- **Reason**: `` `${HARVEST_BASE_URL}/users?per_page=1` `` where `HARVEST_BASE_URL = 'https://harvest.greenhouse.io/v1'` is a hardcoded module constant (greenhouse.adapter.ts:12). Recruiter-stored credentials become the HTTP Basic `Authorization` header only (baseHeaders(), line 183) — they never touch the URL. The `not-implemented.adapter.ts` factory selects adapters by `AtsProvider` enum; no adapter accepts a user-supplied base URL.

### [NOT VULNERABLE] Greenhouse ATS — pushCandidate (POST /v1/candidates)
- **File**: `backend/src/ats/adapters/greenhouse.adapter.ts` (line 124)
- **Endpoint / function**: `GreenhouseAdapter.pushCandidate()`
- **Reason**: Fixed `${HARVEST_BASE_URL}/candidates`. Candidate email/name go in the JSON body; `On-Behalf-Of` header comes from stored credentials. Host is a hardcoded constant.

### [NOT VULNERABLE] Greenhouse ATS — attachSummaryNote (POST notes)
- **File**: `backend/src/ats/adapters/greenhouse.adapter.ts` (lines 197-212)
- **Endpoint / function**: `GreenhouseAdapter.attachSummaryNote()`
- **Reason**: `` `${HARVEST_BASE_URL}/candidates/${candidateId}/activity_feed/notes` ``. `candidateId` is `String(body.id)` derived from Greenhouse's **own** candidate-create response (greenhouse.adapter.ts:155), not from the user. Host is hardcoded.

### [NOT VULNERABLE] Google Calendar — upsertEvent
- **File**: `backend/src/calendar/adapters/google-calendar.adapter.ts` (lines 94-97)
- **Endpoint / function**: `GoogleCalendarAdapter.upsertEvent()`
- **Reason**: Host hardcoded to `https://www.googleapis.com/calendar/v3/...`. `calendarId` and `existingEventId` are interpolated into path segments but each is wrapped in `encodeURIComponent()` (lines 92, 95), which escapes `/ : ? #`, so they cannot break out to a different host/path. Values originate from the OAuth exchange / stored connection, not raw user input.

### [NOT VULNERABLE] Google Calendar — deleteEvent
- **File**: `backend/src/calendar/adapters/google-calendar.adapter.ts` (lines 122-123)
- **Endpoint / function**: `GoogleCalendarAdapter.deleteEvent()`
- **Reason**: Fixed googleapis host; `calendarId`/`eventId` `encodeURIComponent`-escaped into path segments only.

### [NOT VULNERABLE] Google Calendar — getFreeBusy
- **File**: `backend/src/calendar/adapters/google-calendar.adapter.ts` (lines 142-143)
- **Endpoint / function**: `GoogleCalendarAdapter.getFreeBusy()`
- **Reason**: Fully hardcoded URL `https://www.googleapis.com/calendar/v3/freeBusy`.

### [NOT VULNERABLE] Google Calendar — OAuth token exchange
- **File**: `backend/src/calendar/adapters/google-calendar.adapter.ts` (lines 164-176, call at 172)
- **Endpoint / function**: `GoogleCalendarAdapter.tokenRequest()`
- **Reason**: Fully hardcoded `https://oauth2.googleapis.com/token`. OAuth `code` and `redirect_uri` travel in the form body; `redirect_uri` itself is built server-side from `CALENDAR_OAUTH_REDIRECT_BASE`/`BACKEND_URL` env (calendar-connection.service.ts:284-290), not from the request.

### [NOT VULNERABLE] Google Calendar — fetchEmail (userinfo)
- **File**: `backend/src/calendar/adapters/google-calendar.adapter.ts` (lines 195-197)
- **Endpoint / function**: `GoogleCalendarAdapter.fetchEmail()`
- **Reason**: Fully hardcoded `https://www.googleapis.com/oauth2/v2/userinfo`.

### [NOT VULNERABLE] Microsoft Calendar — upsertEvent
- **File**: `backend/src/calendar/adapters/microsoft-calendar.adapter.ts` (lines 96-99)
- **Endpoint / function**: `MicrosoftCalendarAdapter.upsertEvent()`
- **Reason**: Host hardcoded to `https://graph.microsoft.com/v1.0/me/events`; `existingEventId` `encodeURIComponent`-escaped into a path segment only.

### [NOT VULNERABLE] Microsoft Calendar — deleteEvent
- **File**: `backend/src/calendar/adapters/microsoft-calendar.adapter.ts` (lines 122-123)
- **Endpoint / function**: `MicrosoftCalendarAdapter.deleteEvent()`
- **Reason**: Fixed graph.microsoft.com host; `eventId` `encodeURIComponent`-escaped.

### [NOT VULNERABLE] Microsoft Calendar — getFreeBusy
- **File**: `backend/src/calendar/adapters/microsoft-calendar.adapter.ts` (lines 142-143)
- **Endpoint / function**: `MicrosoftCalendarAdapter.getFreeBusy()`
- **Reason**: Fully hardcoded `https://graph.microsoft.com/v1.0/me/calendar/getSchedule`.

### [NOT VULNERABLE] Microsoft Calendar — OAuth token exchange
- **File**: `backend/src/calendar/adapters/microsoft-calendar.adapter.ts` (lines 178-194, call at 187)
- **Endpoint / function**: `MicrosoftCalendarAdapter.tokenRequest()`
- **Reason**: `` `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token` `` where `tenant = process.env.MICROSOFT_OAUTH_TENANT ?? 'common'` (line 181). The only dynamic segment is an env var, not user input.

### [NOT VULNERABLE] Microsoft Calendar — fetchEmail (/me)
- **File**: `backend/src/calendar/adapters/microsoft-calendar.adapter.ts` (line 215)
- **Endpoint / function**: `MicrosoftCalendarAdapter.fetchEmail()`
- **Reason**: Fully hardcoded `https://graph.microsoft.com/v1.0/me`.

### [NOT VULNERABLE] ElevenLabs — getSignedUrl
- **File**: `backend/src/elevenlabs/elevenlabs.service.ts` (lines 99-107)
- **Endpoint / function**: `ElevenlabsService.getSignedUrl()` (reached from `GET /elevenlabs/token?agentId=`)
- **Reason**: `` `${SIGNED_URL_ENDPOINT}?agent_id=${encodeURIComponent(agentId)}` `` where `SIGNED_URL_ENDPOINT` is the hardcoded `https://api.elevenlabs.io/v1/convai/conversation/get_signed_url` (line 78). `agentId` is genuinely user-supplied but is `encodeURIComponent`-escaped and confined to the **query string** of a fixed host — it cannot change scheme/host/port or reach an internal service.

### [NOT VULNERABLE] ElevenLabs — getConversationTranscript
- **File**: `backend/src/elevenlabs/elevenlabs.service.ts` (lines 149-155)
- **Endpoint / function**: `ElevenlabsService.getConversationTranscript()`
- **Reason**: `` `${CONVERSATION_ENDPOINT}/${encodeURIComponent(conversationId)}` `` on the hardcoded host `https://api.elevenlabs.io/v1/convai/conversations`. `conversationId` is escaped and confined to one path segment of a fixed host.

### [NOT VULNERABLE] ElevenLabs — getConversationAudio
- **File**: `backend/src/elevenlabs/elevenlabs.service.ts` (lines 233-240)
- **Endpoint / function**: `ElevenlabsService.getConversationAudio()`
- **Reason**: `` `${CONVERSATION_ENDPOINT}/${encodeURIComponent(conversationId)}/audio` `` — fixed host, escaped single path segment.

### [NOT VULNERABLE] Email — Resend transport
- **File**: `backend/src/email/email.service.ts` (line 56)
- **Endpoint / function**: `EmailService.sendViaResend()`
- **Reason**: Fully hardcoded `https://api.resend.com/emails`. The recipient (`input.to`) is an email address in the JSON body, not an HTTP destination.

### [NOT VULNERABLE] Email — SMTP transport (nodemailer)
- **File**: `backend/src/email/email.service.ts` (lines 88-95, transport at 95)
- **Endpoint / function**: `EmailService.sendViaSmtp()`
- **Reason**: `nodemailer.createTransport(smtpUrl)` where `smtpUrl = process.env.SMTP_URL` (line 37). The SMTP server is an operator-configured env var; no user input selects the mail host.

### [NOT VULNERABLE] Google Gemini SDK (all LLM call sites)
- **File**: `backend/src/users/gemini-analysis.service.ts:125`, `backend/src/interviews/interviews.service.ts:478`, `backend/src/interviews/plan-generator.service.ts:162`, `backend/src/jobs/recruiter-copilot.service.ts:101`, `backend/src/reports/composite.service.ts:107`, `backend/src/coding-interview/code-review.service.ts:210`, `backend/src/coding-interview/coding-hint.service.ts:64`, `backend/src/coding-interview/coding-question-generator.service.ts:81`, `backend/src/coding-interview/coding-problem-selector.service.ts:123`
- **Endpoint / function**: `new GoogleGenerativeAI(apiKey).getGenerativeModel({ model })`
- **Reason**: The `@google/generative-ai` SDK targets Google's fixed `generativelanguage.googleapis.com` endpoint. No call site passes a `baseUrl`/`requestOptions.baseUrl`/custom endpoint override (verified by grep). Untrusted text (CV/transcript/prompt) is request **content**, not a destination. No user influence on the outbound host.

### [NOT VULNERABLE] Clerk webhook — Request object (not dispatched)
- **File**: `backend/src/webhooks/clerk-webhook.controller.ts` (lines 76-84)
- **Endpoint / function**: `POST /webhooks/clerk`
- **Reason**: `new Request('https://webhook.internal/clerk', {...})` constructs a placeholder `Request` (hardcoded literal) purely to hand the raw body + `svix-*` headers to `verifyWebhook()` for HMAC signature verification. It is never `fetch`ed — no network request is issued to that URL.

### [NOT VULNERABLE] candidate-job-posts — no outbound request exists
- **File**: `backend/src/candidate-job-posts/candidate-job-posts.service.ts` (lines 83-198)
- **Endpoint / function**: `CandidateJobPostsService.create()` (`POST /candidate/job-posts`)
- **Reason**: Explicitly reviewed per scope. The module accepts **pasted text only** (`dto.sourceText`) and runs a deterministic in-process parser (regex/keyword extraction over the string). There is no `fetch`, `new URL`, or any HTTP client in this module — it does not fetch a job-posting URL. No SSRF surface.
