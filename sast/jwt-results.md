# JWT Analysis Results: Karworks (AI Video Interview Platform)

## Executive Summary
- Verification sites analyzed: 5
- Vulnerable: 0
- Likely Vulnerable: 0
- Not Vulnerable: 5
- Needs Manual Review: 0

**Overview.** Authentication is fully Clerk-managed. There is **no manual JWT
library** in either app — a search across `backend/src` and the frontend for
`jsonwebtoken`, `jose`, `jwt-decode`, `@nestjs/jwt`, `passport-jwt`, `jwt.verify`,
`jwt.sign`, `jwt.decode`, `decodeJwt`, and unverified base64 payload parsing found
**no risky manual handling**. All token verification goes through Clerk's SDK
(`@clerk/backend` `verifyToken` / `verifyWebhook`, `@clerk/nextjs` middleware),
which fixes the algorithm to the instance's signing key type, verifies the
signature against Clerk's JWKS, and enforces `exp`/`nbf` — the token's own `alg`
header is not trusted, so `alg:none` and RS256→HS256 confusion do not apply. The
two inbound webhook signature schemes (Clerk Svix, ElevenLabs HMAC) and one
homemade HMAC-signed OAuth `state` token were reviewed and are correctly
implemented. The `Buffer.from(_, 'base64')` hits in
`backend/src/common/crypto/credential-cipher.ts` are AES-256-GCM credential
decryption, and `atob(...)` in `frontend/components/interview/avatar/audio-amplitude.ts`
decodes audio data — neither is token handling.

## Findings

### [NOT VULNERABLE] Bearer JWT verification in ClerkAuthGuard
- **File**: `backend/src/common/guards/clerk-auth.guard.ts` (lines 40-62)
- **Endpoint / function**: `ClerkAuthGuard.canActivate` — guards all protected REST routes
- **Reason**: Verifies via `verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY })`.
  Clerk's SDK performs full signature verification against the instance's keys and
  enforces standard time claims; it does not honor an attacker-chosen `alg`. The
  algorithm is not caller-selectable, signature verification cannot be disabled,
  and the secret is a strong Clerk-issued key loaded from env (required at boot in
  prod — see `production-env.ts`). Org/tenant context (`orgId`/`orgRole`) is read
  from the *verified* payload only after verification succeeds. No `jwt.decode`,
  no manual `alg`/`kid`/`jwk`/`jku` handling.

### [NOT VULNERABLE] WebSocket handshake JWT verification (realtime gateway)
- **File**: `backend/src/notifications/notifications.gateway.ts` (lines 61-95; verify at line 70)
- **Endpoint / function**: `NotificationsGateway.handleConnection` — Socket.IO `/realtime`
- **Reason**: Same `verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY })`
  path as the HTTP guard, applied to `handshake.auth.token` (or `Authorization`
  header). Sockets with a missing/invalid token are disconnected; only `sub` from
  the verified payload is used to join user/org rooms. No decode-only path, no
  algorithm ambiguity.

### [NOT VULNERABLE] Clerk inbound webhook signature (Svix / Standard Webhooks)
- **File**: `backend/src/webhooks/clerk-webhook.controller.ts` (lines 61-96; verify at line 88)
- **Endpoint / function**: `POST /webhooks/clerk` → `handleClerkEvent`
- **Reason**: Verifies with Clerk's `verifyWebhook(webRequest, { signingSecret: secret })`
  over the **raw** request bytes (`req.rawBody`, enabled via
  `NestFactory.create(AppModule, { rawBody: true })`), passing the `svix-id`,
  `svix-timestamp`, and `svix-signature` headers. If `CLERK_WEBHOOK_SECRET` is
  unset the endpoint returns 401 (never accepts unauthenticated traffic); a bad
  signature throws 401. Svix enforces the timestamp/replay window internally.
  Correct implementation.

### [NOT VULNERABLE] ElevenLabs inbound webhook HMAC signature
- **File**: `backend/src/webhooks/elevenlabs-webhook.controller.ts` (lines 186-255; verify called at line 75)
- **Endpoint / function**: `POST /webhooks/elevenlabs/conversation-completed` → `verifySignature`
- **Reason**: Recomputes `HMAC-SHA256(secret, "<t>.<rawBody>")` over the raw bytes
  and compares in constant time. Specifically: parses `t=`/`v0=` from the header;
  rejects a non-finite timestamp; enforces a replay window
  (`Math.abs(now - t) > tolerance` → 401, default 30 min); length-checks the two
  buffers **before** `timingSafeEqual` (avoiding its throw-on-length-mismatch); and
  returns 401 when `ELEVENLABS_WEBHOOK_SECRET` is unset. The `/test` sibling
  endpoint is hard-gated by `NODE_ENV === 'production'`. Textbook-correct HMAC
  verification.

### [NOT VULNERABLE] Homemade HMAC-signed OAuth `state` token (calendar connect)
- **File**: `backend/src/calendar/calendar-connection.service.ts` (`signState` 313-317, `verifyState` 319-341, `sign` 343-350; used at 63 and 78)
- **Endpoint / function**: calendar OAuth connect/callback (`verifyState(input.state)`)
- **Reason**: This is a custom `base64url(json).base64url(HMAC-SHA256(body))` token
  used as the OAuth `state`/CSRF value. `verifyState` recomputes the HMAC over the
  body, length-checks, compares with `timingSafeEqual`, then parses, validates the
  claim shape (`clerkOrgId`/`clerkUserId`/`provider`/`issuedAt`), and enforces a
  15-minute expiry — the signature is verified **before** any claim is trusted.
  This is a correct construction (no `alg` field to confuse; not a JWT).
- **Hardening note (Low, not exploitable in prod)**: `sign()` (line 343-349) falls
  back through `CALENDAR_STATE_SECRET ?? CLERK_SECRET_KEY ?? ATS_CREDENTIAL_KEY ??
  'dev-calendar-state-secret'`. The final literal is a weak hardcoded secret; if it
  were ever the effective key, an attacker could forge a valid `state`. In practice
  it is unreachable in production: `CLERK_SECRET_KEY` and `ATS_CREDENTIAL_KEY` are
  both in `REQUIRED_PROD_ENV` (`backend/src/common/config/production-env.ts:9-29`),
  so boot fails without them and the effective HMAC secret is a strong Clerk key.
  Recommended hardening: require a dedicated `CALENDAR_STATE_SECRET` and remove the
  `'dev-calendar-state-secret'` literal fallback so a misconfigured non-prod/self-host
  deploy cannot silently sign with a public value.
- **Dynamic Test** (hardening validation only): with all of `CALENDAR_STATE_SECRET`,
  `CLERK_SECRET_KEY`, `ATS_CREDENTIAL_KEY` unset, forge
  `state = base64url(JSON({clerkOrgId, clerkUserId, provider:"GOOGLE", issuedAt: Date.now()}))`
  and append `.` + `HMAC-SHA256("dev-calendar-state-secret", body)` (base64url), then
  hit the OAuth callback; a 200 would confirm the fallback is reachable. In a
  correctly configured prod deployment this is rejected (secret is the Clerk key).
