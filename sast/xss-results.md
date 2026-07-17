# XSS Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary
- Sink sites analyzed: 4
- Vulnerable: 0
- Likely Vulnerable: 0
- Not Vulnerable: 4
- Needs Manual Review: 0

**Scope note.** The frontend is Next.js 16 / React 19. React/JSX auto-escapes all
interpolated text, so the assessment focused on escape hatches. A full-frontend
sweep (`frontend/app`, `frontend/components`, `frontend/hooks`, `frontend/lib`,
`frontend/proxy.ts`) for `.innerHTML`, `.outerHTML`, `document.write`,
`insertAdjacentHTML`, `srcdoc`, `createContextualFragment`, `new Function`,
`eval(`, `setAttribute('on…'/'href'/'src', …)` returned **zero matches**. The only
`dangerouslySetInnerHTML` in the entire frontend is the static theme-bootstrap
script in `layout.tsx`. No markdown/HTML-rendering library is present
(no `react-markdown`, `marked`, `remark`, `rehype`, `dompurify`, `sanitize-html`).
No `next/script` renders user data. No `window`-level `postMessage`/`message`
listener exists (the `onMessage` hits are ElevenLabs transcript callbacks whose
payload is rendered as escaped React text). The public `/share/interview/[id]` and
`/(app)/jobs` pages render recruiter/candidate text purely through JSX (no raw-HTML
sink). No reflected/DOM XSS path from `location.*`/query params to a sink was found.

**Defense-in-depth observation (not a finding).** There is **no Content-Security-Policy**
anywhere. The Next.js frontend sets no security headers (`frontend/next.config.ts`
has no `headers()`), and the NestJS API explicitly disables helmet's CSP
(`backend/src/main.ts:40` — `helmet({ contentSecurityPolicy: false })`). The API
serves no HTML, so API-side CSP-off is low impact, but the frontend serving no CSP
means any future HTML-injection sink would have no second layer of mitigation.
Adding a CSP to the frontend is recommended as hardening.

## Findings

### [NOT VULNERABLE] Static theme-bootstrap script via dangerouslySetInnerHTML
- **File**: `frontend/app/layout.tsx` (lines 43-47)
- **Endpoint / function / component**: `RootLayout` `<head>` inline `<script>`
- **Reason**: The `__html` value is `THEME_BOOTSTRAP_SCRIPT`, imported from
  `frontend/lib/theme.ts` (lines 12-46). It is a compile-time constant template
  literal assembled only from static string constants (`THEME_STORAGE_KEY`,
  `THEME_COOKIE_NAME`, `SYSTEM_DARK_QUERY`), each `JSON.stringify`-embedded. No
  request data, prop, cookie, or query value is interpolated into the script text.
  This is the standard Next.js "theme flash" prevention pattern. The script reads
  `localStorage`/`document.cookie` at runtime, but that is the browser executing
  fully author-controlled code — the injected markup itself is 100% static.

### [NOT VULNERABLE] OG share-image generation
- **File**: `frontend/app/share/interview/[id]/opengraph-image.tsx` (lines 56-217)
- **Endpoint / function / component**: `Image()` default export (Next `opengraph-image`)
- **Reason**: Two independent reasons.
  (1) Output context is a **PNG raster**, not HTML/JS — `next/og` `ImageResponse`
  renders through Satori to an image; there is no browser HTML/JS execution context.
  (2) Even the values placed into the layout are non-free-text: `data.overallScore`,
  `data.cvScore`, `data.interviewScore` are numbers; `topicLabel`/`difficultyLabel`
  come from static lookup maps keyed on enum values (`SPECIALIZATION_LABELS`,
  `DISCIPLINE_LABELS`, `INTERVIEW_CATEGORY_LABELS`, `INTERVIEW_DIFFICULTY_LABELS`).
  No candidate/recruiter-supplied string is rendered. `data` originates from
  `fetchPublicInterview(id)` against the strict-whitelist public DTO.

### [NOT VULNERABLE] Recruiter scorecard PDF generation
- **File**: `backend/src/jobs/pdf.service.ts` (lines 87-295)
- **Endpoint / function / component**: `PdfService.renderCandidateScorecard(s)` →
  served by `recruiter-candidates.controller.ts` (`Content-Type: application/pdf`,
  `Content-Disposition: attachment`, lines 131-151)
- **Reason**: Rendering uses `@react-pdf/renderer` primitives (`<Text>`, `<View>`).
  User-influenced fields (`candidateLabel`, `jobTitle`, `targetRole`, `status`,
  `stage.detailedFeedback`, `pros`/`cons`, skill names) are passed only as `<Text>`
  children, which `@react-pdf/renderer` lays out as PDF text content — it does not
  interpret HTML tags or embed executable JavaScript. Output is a binary PDF served
  as `application/pdf` + `attachment`, not an HTML document. No HTML/JS/DOM sink.

### [NOT VULNERABLE] Candidate-submitted assignment link rendered as an anchor href
- **File**: `frontend/components/applications/recruiter-application-workspace.tsx` (lines 667-676)
- **Endpoint / function / component**: `AssignmentSubmissionReview` — `<a href={submission.linkUrl} target="_blank" rel="noreferrer">`
- **Reason**: `linkUrl` is candidate-supplied (assignment submission), so a
  `javascript:`-URI href would be a stored-XSS concern against the reviewing
  recruiter. However it is validated at write time: `SubmitAssignmentDto.linkUrl`
  carries `@IsUrl({ require_protocol: true })` (`backend/src/applications/dto/application-workflow.dto.ts:493`)
  under the global `ValidationPipe` (`whitelist` + `forbidNonWhitelisted` +
  `transform`). `class-validator`'s `@IsUrl` defaults to the protocol allowlist
  `http`/`https`/`ftp`, so `javascript:`, `data:`, and `vbscript:` scheme values are
  rejected before persistence (`applications.service.ts:710` stores `dto.linkUrl`).
  The anchor also uses `rel="noreferrer"` (implies `noopener`), preventing
  reverse-tabnabbing. The stored value can only be a real http(s)/ftp URL, so the
  href cannot execute script. (An external link is inherent, intended functionality.)
- **Note**: `openFile()` at line 594-608 calls `window.open(url, "_blank", "noopener,noreferrer")`
  where `url` comes from `fetchApplicationSubmissionFileUrl(...)` — a backend-issued
  file-serving URL, not raw candidate input — so it is likewise not user-controlled.
