# RCE Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary
- Sinks analyzed: 1 (the intentional Piston code-execution surface)
- Vulnerable: 0
- Likely Vulnerable: 0
- Not Vulnerable: 1
- Needs Manual Review: 0

**Severity roll-up:** Critical 0 · High 0 · Medium 0 · Low 0.

**Recon result — no classic RCE sinks in application code.** A repo-wide search
found **zero** OS-command sinks (`child_process`, `exec`, `execSync`, `spawn`,
`execFile`), **zero** code-evaluation sinks (`eval`, `new Function`, `vm.runIn*`,
dynamic `require(var)`), and **zero** unsafe-deserialization sinks. The two
grep hits in `backend/src` are false positives, not sinks:
- `backend/src/reports/composite.service.ts:248` — the literal string
  `"(… voice eval(s), …)"` inside a template string (human-readable text; the
  word "evaluation" abbreviated). No call.
- `backend/src/interviews/interviews.service.ts:2520` — `` /\[(\d{3})\s/.exec(error.message) `` is `RegExp.prototype.exec` (pattern matching), not command execution.

**Deserialization** is `JSON.parse` only across the backend (LLM JSON responses,
decrypted-credential blobs, Piston output bodies, DB `Json` columns). `JSON.parse`
has no code-execution semantics and is explicitly out of scope per the skill.
No `node-serialize`, `js-yaml`/`yaml.load`, `serialize-javascript`, `Marshal`,
`pickle`, or `XMLDecoder`-style deserializers are present in code or in
`backend/package.json` (`NONE in deps`).

The sole code-execution surface is **Piston**, invoked from
`ExecutorService`. This is intentional sandboxed execution of candidate-submitted
code and is assessed below.

## Findings

### [NOT VULNERABLE] Piston sandbox invocation (candidate code execution by design)
- **File**: `backend/src/coding-interview/executor.service.ts` (lines 99-198; sink `fetch` at 172, payload built 104-116)
- **Endpoint / function**: `ExecutorService.runCode()` / `.execute()`; reached from `CodingSubmissionService` (`coding-submission.service.ts:193`) and `CodingQuestionGeneratorService` (`coding-question-generator.service.ts:203,207`), ultimately `POST /coding-interview/...` (Clerk-authed).
- **Category**: Code execution (sandboxed by design) — not OS Command Injection, not eval, not deserialization.
- **Issue considered**: Candidate-submitted source code is sent to Piston (`ghcr.io/engineer-man/piston`) and executed. The two questions per the task: (a) is `PISTON_BASE_URL` user-controllable? (b) is anything beyond the sandboxed code injected into the execution request?
- **Reason (Not Vulnerable)**:
  1. **Base URL is server-side config, not user input.** `const baseUrl = this.requireEnv('PISTON_BASE_URL')` (line 104) reads `process.env['PISTON_BASE_URL']` (`requireEnv`, lines 306-314). No request field, header, body, or param influences it. The outbound target is fixed at deploy time — no SSRF/redirection via this value.
  2. **No shell, no command string.** The sink is a single `fetch(\`${baseUrl}/api/v2/execute\`, { method:'POST', body: JSON.stringify(payload) })` (lines 172-176). Execution is delegated over HTTP+JSON to Piston's nsjail-isolated runner; the Node backend never constructs or runs an OS command, so there is no shell-metacharacter injection surface at this boundary.
  3. **Only `sourceCode` + optional `stdin` are user-controlled, both destined for the sandbox by design.** The payload (lines 109-116) is: `language`/`version` from the hardcoded `PISTON_LANGUAGE_MAPPING` table; `files[].name` from the hardcoded `PISTON_SOURCE_FILENAMES` table; `files[].content = sourceCode`; optional `stdin`; and constant `run_timeout`/`compile_timeout`. Running the candidate's `sourceCode` is the intended product behavior, inside Piston's per-submission nsjail + tmpfs jail with wall-time/memory caps and network disabled by default (see class doc, lines 57-63).
  4. **`language` is strictly allowlisted**, so it cannot be abused to select an unexpected runtime or break the mapping: DTO validation `@IsIn(SUPPORTED_LANGUAGES)` (`dto/run-submission.dto.ts:82`) plus a defensive `normaliseLanguage()` that throws on anything outside `SUPPORTED_LANGUAGES` (`coding-submission.service.ts:511-518`). It is used only as an object key into constant maps, never interpolated into the URL or a command.
- **Taint trace**: `req.body.code` → (validated language) → `CodingSubmissionService` wraps source → `ExecutorService.runCode(language, wrappedSource, stdin?)` → JSON `payload` → `fetch(process.env.PISTON_BASE_URL + '/api/v2/execute')`. Attacker controls `sourceCode`/`stdin` only; both land inside the sandbox, which is the design. Attacker does **not** control the destination URL or any host-side command.
- **Impact**: None at the application/host boundary. Any code execution is confined to the Piston sandbox. Residual risk is entirely a deployment concern (the sandbox must not be publicly reachable and network egress must stay disabled) — not an injectable code path in this repo.
- **Remediation**: No code change required. Operationally: keep `PISTON_BASE_URL` pointed at a localhost/VM-only Piston instance, keep Piston network egress off, and ensure the executor is never exposed to untrusted networks. Do not interpolate any user value into `baseUrl` or the request path in future changes.
- **Dynamic Test** (should confirm the sandbox holds and the host is unaffected — expect no host-side effect, no SSRF):
  ```
  # 1) Attempt an in-code "escape" — candidate source that tries to reach the host.
  #    Expected: runs inside nsjail, no network (egress disabled), no host FS access.
  #    Submit via the coding-submission endpoint with language=python:
  #      import os; print(open('/etc/hostname').read())      # reads the JAIL's file, not the host
  #      import socket; socket.create_connection(('169.254.169.254',80))  # should fail: network off
  #
  # 2) Confirm PISTON_BASE_URL cannot be redirected by the client: there is no
  #    request field that maps to it — grep proves it is env-only.
  #      curl -sS -X POST https://<host>/coding-interview/<id>/submit \
  #           -H "Authorization: Bearer <clerk_jwt>" -H "Content-Type: application/json" \
  #           -d '{"language":"python","code":"print(1)","pistonBaseUrl":"http://attacker/"}'
  #    Expected: the extra field is stripped by the global ValidationPipe
  #    (whitelist + forbidNonWhitelisted) and execution still targets the env URL.
  ```
