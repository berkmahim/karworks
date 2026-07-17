# Hardcoded Secrets Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary

**No real hardcoded secrets are committed to the repository.** Environment
files carrying live credentials are correctly gitignored and untracked; every
secret-shaped string in tracked source is a documented placeholder, a
deliberate test dummy, or a runtime `process.env` interpolation.

- Candidates analyzed: 5
- **Vulnerable: 0**
- **Likely Vulnerable: 0**
- **Needs Manual Review: 0**
- Not Vulnerable: 5

Scope note: this is a NestJS (backend, server-only) + Next.js (frontend,
client-exposed) monorepo. The skill weights client-reachable code most heavily.
No secret — real or placeholder — was found in any client-side file
(`frontend/**`), and no hardcoded `NEXT_PUBLIC_*` value exists.

---

## Verification Evidence

Commands run against **git-tracked files only** at
`/Users/berkmahim/Projects/karworks`.

**1. No `.env` / `.env.local` / `.env.production` is tracked (empty result — the key guarantee):**
```
$ git ls-files | grep -E "\.env$|\.env\.local$|\.env\.production$"
(no output)
```

**2. Only `.example` templates are tracked under `.env*`:**
```
$ git ls-files | grep -E "\.env"
backend/.env.example
deploy/env/prod.env.example
deploy/env/test.env.example
```

**3. No private-key / keystore material is tracked:**
```
$ git ls-files | grep -iE "\.(pem|key|p12|pfx|keystore|jks)$"
(no output)
```

**4. `.gitignore` coverage is correct across all three files:**
- Root `/.gitignore`: `.env`, `.env.local`, `.env.*.local`, `deploy/env/*.env` (with `!.env.example` opt-in for templates).
- `backend/.gitignore`: `.env` and `uploads/` ("Local file storage — LocalStorageProvider writes uploads here. Never commit.").
- `frontend/.gitignore`: `.env*` and `*.pem`.

**5. No tracked upload artifacts** (`git ls-files | grep -i uploads/` returns only the React component `frontend/components/resume-analysis/cv-upload-card.tsx`, not stored files).

**6. High-confidence token scan** (`sk_live_`, `sk_test_…`, `pk_live_`, `whsec_…`, `AKIA…`, `-----BEGIN … PRIVATE KEY-----`, `xoxb-`, `ghp_`, `github_pat_`, `AIza…`, `GOCSPX-`, `SG.`, `sk-ant-`, `sk-proj-`) across all 710 tracked files matched only two files — `backend/src/common/config/production-env.spec.ts` (test dummies) and `deploy/env/prod.env.example` (placeholders). Both are dispositioned below.

**7. Supplementary scans all clean:** hardcoded `Bearer`/`Basic` auth headers — none; hex-64 / 40-char-base64 (AWS secret) / Twilio SID literals in non-test source — none; secret-named variable assignments to string literals (excluding `process.env`) — none. Service keys (`GOOGLE_GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `RESEND_API_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`, `ATS_CREDENTIAL_KEY`, `DATABASE_URL`, `REDIS_URL`) appear in tracked code only as `process.env` reads, error/log message strings, comments, or the required-env-name array in `production-env.ts` — never as literal values.

---

## Findings

_No Vulnerable, Likely Vulnerable, or Needs Manual Review findings. The five
secret-shaped candidates surfaced during recon are each dispositioned below._

### [NOT VULNERABLE] Clerk keys in production-env test spec
- **File**: `backend/src/common/config/production-env.spec.ts` (lines 6, 10)
- **Secret type**: Stripe-style secret key / Clerk webhook secret (shape only)
- **Reason**: Deliberate test dummies — `CLERK_SECRET_KEY: 'sk_live_x'` and `CLERK_WEBHOOK_SECRET: 'whsec_x'`. The value after the prefix is a single literal `x`; these fixtures drive the production-env validation unit test (`findProductionEnvProblems`) and carry no entropy. Server-side test file, never shipped to a client. Explicitly excluded by the skill's test-fixture rule.

### [NOT VULNERABLE] Test dummy service keys in production-env test spec
- **File**: `backend/src/common/config/production-env.spec.ts` (lines 5, 8, 9, 11, 12)
- **Secret type**: DB/Redis connection strings, Gemini/ATS/Resend keys (shape only)
- **Reason**: Non-credential dummies in the `PROD_OK` test fixture — `DATABASE_URL: 'postgres://prod'`, `REDIS_URL: 'redis://prod-redis:6379'`, `GOOGLE_GEMINI_API_KEY: 'gemini-key'`, `ATS_CREDENTIAL_KEY: 'ats-key'`, `RESEND_API_KEY: 're_x'`. No embedded passwords, no real entropy; used solely to assert the boot-time env validator's pass/fail behavior. Server-side test file.

### [NOT VULNERABLE] Clerk key placeholders in production deploy template
- **File**: `deploy/env/prod.env.example` (lines 24-25)
- **Secret type**: Clerk secret key / webhook secret (shape only)
- **Reason**: Placeholder ellipsis template — `CLERK_SECRET_KEY=sk_live_...` and `CLERK_WEBHOOK_SECRET=whsec_...`. Committed `*.example` template documenting the required variable names; the real values live in `deploy/env/*.env`, which is gitignored. No actual key material present.

### [NOT VULNERABLE] Secret placeholders in backend .env.example
- **File**: `backend/.env.example` (e.g. lines 16, 20, 41, 44, 51, 61, 68, 83-85, 105, 115, 125, 127)
- **Secret type**: Clerk / OpenAI / ElevenLabs / Gemini / R2 / Resend / ATS / OAuth secrets (documented template)
- **Reason**: Every value is a self-describing placeholder (`sk_test_your_secret_key_here`, `whsec_your_webhook_secret_here`, `your_elevenlabs_api_key_here`, `your_google_gemini_api_key_here`, `your_secret_access_key`, `generate-with: openssl rand -base64 48`) or empty. File header states "This file is safe to commit." Intended documentation template, matched by the skill's placeholder rule.

### [NOT VULNERABLE] Postgres connection string in deploy compose
- **File**: `deploy/docker-compose.deploy.yml` (line 31)
- **Secret type**: PostgreSQL connection string
- **Reason**: `DATABASE_URL: ${DATABASE_URL:-postgresql://postgres:${POSTGRES_PASSWORD}@postgres:5432/karworks}` — the password is a shell/compose variable interpolation (`${POSTGRES_PASSWORD}`), not a literal. `POSTGRES_PASSWORD` itself is supplied from the gitignored `deploy/env/*.env` (the tracked `prod.env.example` shows only `POSTGRES_PASSWORD=change-me-strong-random`). No hardcoded credential. (Infra/compose file is also server-side, outside client-reachable code.)

---

## Conclusion

The repository follows correct secret-hygiene practices: real credentials are
externalized to gitignored `.env` / `deploy/env/*.env` files, consumed at
runtime via `process.env`, validated at boot in production
(`backend/src/common/config/production-env.ts`), and represented in source only
by committed `*.example` templates and test dummies. **Zero real secrets are
committed. No remediation required.**
