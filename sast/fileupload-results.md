# File Upload Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary
- Upload sites analyzed: 2
- Vulnerable: 0
- Likely Vulnerable: 0
- Needs Manual Review: 1
- Not Vulnerable: 1

**Verdict: No unrestricted / RCE file-upload vulnerability found.** Neither
upload path allows an attacker to get an executable file executed. The résumé
upload never persists the file (it is parsed in-memory by `pdf-parse` and
discarded). The assignment-submission upload enforces a per-assignment
**extension allowlist**, re-validates on store, renames every file to a
server-generated UUID on disk, and serves bytes through a NestJS/Express stream
(`stream.pipe(res)`) — Node does not execute uploaded files the way an
Apache/PHP handler would, so there is no web-shell RCE. The assignment site is
flagged **Needs Manual Review** (not Vulnerable) for two deployment-dependent,
non-RCE weaknesses: files are served **without** `Content-Disposition:
attachment` or `X-Content-Type-Options: nosniff`, and the allowlist is
recruiter-configurable with no character/extension restriction — together these
could enable stored-HTML/SVG XSS on the API origin if a recruiter allowlists
`html`/`svg` (a different vulnerability class, noted here for completeness).

---

## Findings

### [NEEDS MANUAL REVIEW] Assignment submission upload
- **File**: `backend/src/applications/candidate-applications.controller.ts` (lines 117-166) → `backend/src/applications/applications.service.ts` (`submitAssignment` 663-748, `validateSubmissionFile` 1552-1568, `storeSubmissionFile` 1570-1589) → `backend/src/storage/local-storage.provider.ts` (`uploadFile` 37-62)
- **Endpoint / function**: `POST /applications/assignments/:assignmentId/submissions` (Clerk-authenticated candidate; org/ownership-scoped)
- **Bypass analysis for classic RCE (all mitigated)**:
  - **Extension check = allowlist, not blocklist**: `validateSubmissionFile` extracts `extname(file.originalname).replace('.', '').toLowerCase()` (last extension only, case-normalized) and requires `assignment.allowedExtensions.includes(extension)` (applications.service.ts:1559-1564). Default allowlist is `['pdf','zip']` (line 65). Double-extension `shell.php.pdf` → resolves to `pdf` (allowed) but is stored as `<uuid>.pdf` and never executed. `.PHP` case bypass fails (`.toLowerCase()` applied).
  - **UUID rename on disk**: `storeSubmissionFile` → `storage.uploadFile(file)` writes `` `${randomUUID()}${ext}` `` (local-storage.provider.ts:49). The user-supplied `file.originalname` is stored only as DB metadata (`fileName`), never as a filesystem path.
  - **Storage / execution**: files land in `STORAGE_LOCAL_ROOT` (default `./uploads`) and are served by `FilesController` via `stream.pipe(res)`. There is no PHP/CGI/script handler; Node will not execute an uploaded `.php`/`.jsp`/`.js`. No RCE.
  - **No archive extraction**: `zip` is allowlisted by default, but the stored zip is never unpacked server-side (no `extractall`/`unzip`/`tar` anywhere in the codebase) → ZipSlip N/A.
- **Residual weaknesses warranting a human look (non-RCE)**:
  1. **Bare interceptor, no size limit**: `@UseInterceptors(FileInterceptor('file'))` is configured with **no** `limits` (candidate-applications.controller.ts:118), unlike the résumé route which sets `limits.fileSize`. The size check (`file.size > assignment.maxFileSizeBytes`, service line 1556) runs only **after** Multer has buffered the whole file into memory → memory-exhaustion DoS (availability, out of the execution scope).
  2. **MIME check is weak and not content-based**: `validateSubmissionFile` only rejects empty or `application/octet-stream` MIME (line 1565). MIME is attacker-controlled; there is no magic-byte verification. The extension allowlist is the real control, so this is defense-in-depth only.
  3. **Served inline + recruiter-controlled allowlist**: `FilesController.streamFile` sets no `Content-Type`, no `Content-Disposition: attachment`, and no `X-Content-Type-Options: nosniff` (files.controller.ts:31-38). `allowedExtensions` is recruiter-settable with only `@IsString/@MaxLength(12)/@ArrayMaxSize(12)` validation and **no character allowlist** (application-workflow.dto.ts:115-126) — a recruiter could allow `html`/`svg`, and a candidate-uploaded `.html`/`.svg` fetched directly from the API origin could execute script (stored XSS). Also note `GET /files/:name` has **no auth guard**, so stored files are readable by anyone who knows the UUID (capability-URL model).
- **Remediation**:
  - Add `limits: { fileSize, files: 1 }` to the `FileInterceptor` so oversized uploads are rejected before buffering (mirror `RESUME_UPLOAD_OPTIONS`).
  - When serving, set `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff` (and an explicit safe `Content-Type`) in `FilesController`.
  - Constrain `allowedExtensions` to a server-side safe set (or validate each item against `^[a-z0-9]{1,12}$` and reject executable/markup types); add magic-byte validation for the declared type.
  - Consider requiring auth/ownership on `GET /files/:name`.
- **Dynamic Test**:
  ```
  # 1. RCE attempt (expected: rejected or stored inert — NOT executed)
  curl -X POST https://api.example.com/applications/assignments/<uuid>/submissions \
    -H "Authorization: Bearer <candidate-jwt>" \
    -F "file=@shell.php;type=application/pdf"
  #   -> 400 "File type .php is not allowed" (default allowlist pdf,zip)
  #      Even if allowlisted, stored as /files/<uuid>.php and NOT executed by Node.

  # 2. DoS pre-check buffering (send > maxFileSizeBytes with an allowed ext)
  curl -X POST https://api.example.com/applications/assignments/<uuid>/submissions \
    -H "Authorization: Bearer <candidate-jwt>" \
    -F "file=@big.pdf;type=application/pdf"   # observe memory use before the 400

  # 3. Stored-XSS (only if recruiter allowlisted html): fetch inline
  curl -i https://api.example.com/files/<uuid>.html   # check for missing
  #      Content-Disposition / X-Content-Type-Options headers
  ```

### [NOT VULNERABLE] Résumé upload
- **File**: `backend/src/users/users.controller.ts` (lines 145-197) → `backend/src/users/users.service.ts` (`uploadResume` 516-563)
- **Endpoint / function**: `POST /users/resume` (Clerk-authenticated, throttled 5/min)
- **Reason**: The uploaded file is **never written to disk and never served**. The controller passes only `file.buffer` to `usersService.uploadResume(sub, buffer)` (line 196); the service feeds the buffer to `PDFParse` for text extraction, redacts PII, stores the resulting text in `User.cvText`, then destroys the parser (users.service.ts:528-560). Because there is no storage sink and no serving endpoint for the bytes, there is no filename, no path, and no execution surface. The `fileFilter`/handler MIME check (`application/pdf`) is content-type-only and therefore weak in isolation, but it is irrelevant to file-upload RCE here since the file is discarded after in-memory parsing. The `RESUME_UPLOAD_OPTIONS` also enforce `limits.fileSize` (10 MB) and `files: 1`, so the memory-DoS concern noted for the assignment route does not apply.
