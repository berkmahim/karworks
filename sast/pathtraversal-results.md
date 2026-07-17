# Path Traversal Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary
- Sinks analyzed: 4
- Vulnerable: 0
- Likely Vulnerable: 0
- Needs Manual Review: 0
- Not Vulnerable: 4

**Verdict: No path traversal vulnerabilities found.** The only filesystem
sinks that touch a request-derived path live in `LocalStorageProvider`, and the
one read path exposed to the network (`GET /files/:name`) is gated by an
`isSafePath()` guard that rejects path separators, leading dots, and any
resolved path escaping the storage root. Written files are named with a
server-generated UUID (no user-controlled filename component). No `fs.readFile`
/ `res.sendFile` / archive-extraction sink elsewhere in `backend/src` consumes
a user-influenced path (grep for `readFile`/`createReadStream`/`sendFile`/
`extractall`/`unzip` returned only the storage provider; no zip/tar extraction
exists anywhere).

---

## Findings

### [NOT VULNERABLE] File streaming — GET /files/:name → openStream()
- **File**: `backend/src/storage/local-storage.provider.ts` (openStream lines 76-85; guard `isSafePath` lines 97-109) and `backend/src/storage/files.controller.ts` (lines 31-37)
- **Endpoint / function**: `FilesController.streamFile()` (`GET /files/:name`) → `LocalStorageProvider.openStream(name)`
- **Reason**: The `:name` route param flows into `openStream(path)`, which calls `isSafePath(path)` **before** `join(this.rootDir, path)` and `createReadStream`. `isSafePath` (lines 97-109) rejects the input if it:
  - is empty, or
  - contains `/`, or
  - contains `\`, or
  - contains the platform `sep`, or
  - starts with `.` (blocks `..`, `.env`, dotfiles), and then
  - computes `resolve(this.rootDir, path)` and requires it to satisfy `fullPath.startsWith(this.rootDir + sep) || fullPath === this.rootDir`.
- **Bypass analysis (all fail)**:
  - `../etc/passwd`, `..\\..\\`, `/etc/passwd`, `uploads/../x` → contain `/` or `\` → rejected by the separator checks.
  - Single URL-encoding `%2e%2e%2f...` → Express decodes route params **once** before `@Param`, yielding `../...` which contains `/` → rejected.
  - Double-encoding `%252e%252e%252f` → decodes once to the literal string `%2e%2e%2f`, which contains no real separator and does not start with `.`; `resolve(rootDir, '%2e%2e%2f')` stays inside `rootDir` (percent sequences are treated as a literal filename, not re-decoded by the OS), so `startsWith(rootDir + sep)` holds and `existsSync` then 404s a non-existent literal file — no escape.
  - Leading-dot tricks (`.ssh`, `..`) → rejected by `startsWith('.')`.
  - The prefix check uses `this.rootDir + sep` (trailing separator present), so a sibling directory sharing a name prefix (e.g. `uploads-evil`) cannot satisfy it.
- **Note (defense-in-depth, not exploitable)**: the guard uses lexical `resolve()` rather than `realpath()`, so it does not resolve symlinks. This is not exploitable here because the only way to create a file under `rootDir` is `uploadFile()`, which writes regular files with UUID names from a multipart buffer — an attacker cannot plant a symlink. Routing also constrains `:name` to a single path segment.

### [NOT VULNERABLE] File write — uploadFile() → join(rootDir, safeId)
- **File**: `backend/src/storage/local-storage.provider.ts` (lines 37-62, join at 50)
- **Endpoint / function**: `LocalStorageProvider.uploadFile()` (used by resume + assignment uploads)
- **Reason**: The write path is `join(this.rootDir, safeId)` where `safeId = ` `` `${randomUUID()}${ext}` `` (line 49). The filename is a server-generated UUID; only the extension is derived from the upload, via `extname(file.originalname).toLowerCase()` — and `extname` returns only the trailing extension token (e.g. `.pdf`), which cannot contain a directory separator or traversal sequence. No user-controlled path component reaches the write.

### [NOT VULNERABLE] getFileUrl() path guard
- **File**: `backend/src/storage/local-storage.provider.ts` (lines 64-69, guard call at 65)
- **Endpoint / function**: `LocalStorageProvider.getFileUrl()`
- **Reason**: Runs the same `isSafePath()` guard before building a URL, and `encodeURIComponent`s the path into the returned string. It performs no filesystem read/write itself (URL construction only). Not a traversal sink.

### [NOT VULNERABLE] isSafePath() internal resolve()
- **File**: `backend/src/storage/local-storage.provider.ts` (line 107)
- **Endpoint / function**: `LocalStorageProvider.isSafePath()`
- **Reason**: The `resolve(this.rootDir, path)` here is the guard's own canonicalization step used to enforce the base-directory prefix check, not an independent file-access sink. Covered by the analysis of the two sinks above.
