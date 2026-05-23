# Security & Config Review

A focused pass over secrets/config, auth & multi-tenant isolation, webhooks, and
dependencies — with emphasis on the new recruiter/multi-tenant surfaces.

## Verified solid (no change needed)

- **Secrets**: no `.env` is git-tracked; all are gitignored. No hardcoded keys
  in source. Prod boot asserts `DATABASE_URL`, `CLERK_SECRET_KEY`,
  `FRONTEND_URL` and fails fast if missing.
- **Input validation**: global `ValidationPipe` with `whitelist` +
  `forbidNonWhitelisted` + `transform` — unknown fields are stripped/rejected
  across every DTO.
- **Webhook signatures**:
  - Clerk (`/webhooks/clerk`): Svix signature verification via `verifyWebhook`
    over the raw body; 401 when the secret is unset.
  - ElevenLabs (`/webhooks/elevenlabs`): HMAC-SHA256 compared with
    `timingSafeEqual` (constant-time); secret required; the dev `test` endpoint
    hard-404s in production.
- **Tenant isolation** (recruiter panel): `RecruiterGuard` requires the
  RECRUITER role **and** an active Clerk org. Every recruiter query is
  org-scoped; a posting/flow in another tenant returns **404** (existence never
  leaks). All `:id` params use `ParseUUIDPipe`. Candidate endpoints check
  `candidateId === req.auth.sub`.
- **Rate limits**: global 60/min + tighter per-route caps on the public
  magic-link read (30/min), `from-job` pipeline creation (10/min), and
  evaluation enqueue (20/min).
- **LLM safety**: prompt-injection fencing + directive on untrusted inputs; a
  PII redactor for CV text.

## Fixed in this pass

- **Removed dead, vulnerable deps**: `socket.io` + `@nestjs/platform-socket.io`
  were never used (no gateway/adapter in `src`) and pulled the critical/high
  `ws`/`socket.io-adapter` advisories. Removed.
- **`npm audit fix` (safe, no `--force`)**: backend 11 → 2 vulns (0 critical/
  high), frontend 17 → 4. All semver-compatible criticals + highs resolved.
- **Security headers**: added `helmet`. CSP is intentionally disabled — this is
  a JSON API consumed cross-origin by the Next frontend via fetch, so a CSP on
  its responses adds no real protection (the meaningful CSP is the frontend's),
  and disabling it keeps Swagger usable in dev. HSTS, `X-Content-Type-Options`,
  frameguard, etc. are on.
- **Swagger gated out of production**: `/api/docs` only mounts when
  `NODE_ENV !== 'production'` or `ENABLE_SWAGGER=true` — no longer leaks the
  full API surface publicly by default.

## Remaining / accepted (documented, not blocking a pilot)

- **Residual transitive vulns**: backend 2 moderate (`postcss` — build-tool
  only, not a runtime path); frontend 4 (1 high) under `next` / `postcss` /
  `dompurify` that need a **Next major bump** to clear (`audit fix --force`).
  That's a framework-upgrade decision, deferred to its own task — not forced
  here to avoid breaking Next 16.
- **Per-instance rate limiting**: `ThrottlerModule` uses in-memory storage, so
  caps are per-replica. Single instance today is fine; multi-instance needs a
  Redis-backed `ThrottlerStorage` (pairs with the eval-queue → BullMQ move).
- **Clerk org/membership webhook**: org context is read from the verified JWT
  (`org_id`/`org_role`) and not persisted server-side. Isolation is sound as-is.
  If you later need enforcement beyond the token (e.g. instantly revoking a
  removed member's access mid-session), add an `organizationMembership.*`
  webhook. Not a current vulnerability.
- **CORS** is a single origin (`FRONTEND_URL`). Add an allowlist when you
  introduce preview/staging frontends.
- **Frontend CSP**: Next sets none by default. A response-header CSP on the
  frontend is the higher-value hardening (it governs the user-facing app), but
  needs careful allowlisting for Clerk + charts — worth a dedicated pass.
