# XXE Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary
- Parsing sites analyzed: 3 (candidate surfaces that touch structured/binary input)
- Vulnerable: 0
- Likely Vulnerable: 0
- Not Vulnerable: 3
- Needs Manual Review: 0

**N/A justification.** This is a JSON REST API (NestJS 11) with a Next.js frontend.
There is **no application-level XML parser** anywhere in the codebase. Neither
`backend/package.json` nor `frontend/package.json` declares any XML library — a
search for `xml2js`, `fast-xml-parser`, `libxmljs`, `@xmldom/xmldom`, `xmldom`,
`node-expat`, `sax`, `xmldoc`, `xml-js`, `xpath`, or `libxml` returned no matches.
No source file uses `DOMParser`, `simplexml`, `loadXML`, `ElementTree`, `etree`,
`new XMLParser`, or `.parseString(`. No XInclude/DTD processing exists. The
surfaces that consume attacker-influenced structured or binary input were each
verified below and none reaches an XML external-entity-capable parser.

## Findings

### [NOT VULNERABLE] Résumé upload — pdf-parse text extraction
- **File**: `backend/src/users/users.service.ts` (lines 516-542; parser at line 529)
- **Endpoint / function**: `POST /users/resume` → `UsersService.uploadResume`
- **Reason**: The uploaded résumé is attacker-controlled (PDF-only multipart, 10 MB
  cap), but it is parsed by `pdf-parse` v2.4.5 (`new PDFParse({ data: … }).getText()`),
  which is a **PDF** parser (pdf.js-based), not an XML parser. Only text extraction
  (`getText()`) is invoked; PDF metadata/XMP is not read. pdf.js's internal XMP
  handling does not resolve external entities or DTDs, and no `file://`/`http://`
  entity resolution surface is exposed here. This is a PDF-parsing path, not an XXE
  vector. (Extracted text is additionally null-byte-stripped and PII-redacted before
  storage — see `redactPii` at line 553.)
- **Note**: Malformed-PDF DoS/parser-bug risk is a separate hardening concern and out
  of scope for XXE; the 10 MB cap and try/catch (`BadRequestException` on failure)
  bound it.

### [NOT VULNERABLE] Calendar module — no ICS/XML parsing (generation or inbound)
- **File**: `backend/src/calendar/` (adapters, `calendar-connection.service.ts`, `calendar.controller.ts`, `calendar.types.ts`, `dto/`)
- **Endpoint / function**: recruiter calendar connect/sync
- **Reason**: A search of the calendar module (and the whole backend) for
  `BEGIN:VCALENDAR`, `VEVENT`, `.ics`, `ical`, `node-ical`, `ical.parse`, `importIcs`
  found no ICS or XML handling — neither inbound parsing nor outbound generation.
  Calendar integration is JSON-over-HTTPS to Google/Microsoft provider adapters.
  There is no attacker-supplied XML/ICS reaching any parser.

### [NOT VULNERABLE] Clerk webhook — raw body is JSON, not XML
- **File**: `backend/src/webhooks/clerk-webhook.controller.ts` (lines 61-96)
- **Endpoint / function**: `POST /webhooks/clerk` → `handleClerkEvent`
- **Reason**: The handler rebuilds a `Request` from `req.rawBody.toString('utf8')`
  and passes it to Clerk's `verifyWebhook` (Standard Webhooks / Svix). The body is
  JSON (`primaryEmail`/`orgMembershipFromPayload` read object fields); it is never
  handed to an XML parser. Signature-gated over the raw bytes. No XXE surface.
