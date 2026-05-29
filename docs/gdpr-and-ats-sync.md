# GDPR Self-Service & ATS Sync Engine

Two backend capabilities landed together: candidate-facing GDPR self-service
(data export + account anonymization) and the provider-agnostic ATS **sync
engine** that sits on top of the pre-existing `AtsIntegration` status model
(see `recruiter-collaboration-and-integrations.md` for the status foundation).

---

## GDPR Self-Service

`GdprService` (`backend/src/users/gdpr.service.ts`) implements the two
candidate-facing rights. Both are exposed on the existing `users` controller and
scoped to the **session user only** (`req.auth.sub`); there is no `:id` path
parameter to tamper with.

### Data export — Articles 15 (access) & 20 (portability)

`GET /users/me/export` → `exportUserData(userId)`.

- One `prisma.user.findUnique` with every owned relation included
  (education, experiences, projects, CV analyses, global report, sequential
  interviews, and per-stage interviews with their scorecard, evaluation, coding
  submissions, and coding hints).
- Relations are **split out** of the scalar `user` block into top-level keys so
  the dump is a clean, self-describing tree. `globalReport` is `null` when none
  exists.
- Returns `DataExportResponseDto` carrying `exportedAt`, `schemaVersion`
  (`EXPORT_SCHEMA_VERSION = 1` — bump on any breaking shape change), and the
  data tree.
- The controller streams it as a download: `Content-Type: application/json;
  charset=utf-8`, `Content-Disposition: attachment;
  filename="karworks-data-export.json"`, pretty-printed (`JSON.stringify(…, null,
  2)`). Rate-limited to **5/min** on top of the global 60/min.
- Audited as `gdpr.data.export`.

### Account anonymization — Article 17 (erasure), soft-delete variant

`DELETE /users/me` → `anonymizeAccount(userId)`.

This is a **soft delete**: rows are kept (so recruiter analytics, audit trails,
and aggregate scoring stay intact) but every piece of PII is scrubbed in place.
We deliberately do **not** hard-delete rows or the Clerk identity.

- **Idempotent.** If `User.anonymizedAt` is already set, it returns immediately
  with the existing timestamp and `scrubbed: {}` — no second transaction.
- All scrubs run inside a single `prisma.$transaction`. Interview-scoped tables
  are only touched when the user actually has interviews (the `interviewId IN
  […]` set is discovered first; an empty set skips those `updateMany`s).
- Returns `AnonymizeAccountResponseDto`: `status: 'ANONYMIZED'`, the
  `anonymizedAt` ISO timestamp, and a `scrubbed` count map per entity.
- Audited as `gdpr.account.anonymize`. Rate-limited to **3/min**.

#### Field-scrub map

| Entity | Scrubbed fields |
| --- | --- |
| `User` | `email` → `anonymized+<id>@deleted.invalid`; `bio`, `cvText`, `githubUrl`, `resumeUrl` → `null`; stamps `anonymizedAt` |
| `Education` | `school` → `[redacted]`; `activities` → `null` |
| `Experience` | `company` → `[redacted]`; `description` → `null` |
| `Project` | `name` → `[redacted]`; `description`, `url` → `null` |
| `CvAnalysis` | `projectFeedback`, `marketFit` → `[redacted]`; array cols → `[]`; nullable Json cols (`redFlags`, `starStories`, …) → `Prisma.JsonNull` |
| `GlobalReport` | `technicalIdentity`, `executiveSummary` → `[redacted]`; required Json cols → `[]` |
| `Interview` | `transcript`, `videoUrl`, `conversationId`, `practiceQuestion` → `null` |
| `InterviewEvaluation` | `detailedFeedback` → `[redacted]`; array cols → `[]`; `questionFeedback` → `Prisma.JsonNull` |
| `Scorecard` | `feedbackJson` → `{}` |
| `CodingSubmission` | `code` → `[redacted]`; `behaviorEvents`, `codeReview` → `Prisma.JsonNull` |
| `CodingHint` | `codeSnapshot` → `null` |

**Json-null rule:** nullable Json columns are scrubbed with `Prisma.JsonNull`;
required (NOT NULL) Json columns are scrubbed with an empty `[]`/`{}` so readers
never crash and the NOT NULL constraint holds.

#### Self-as-tenant audit

`AuditService.record` requires a non-null `clerkOrgId`, but a candidate acting on
their own account has no org context. Both GDPR actions pass
`clerkOrgId = userId` (self-as-tenant) so the action is still traceable without a
schema change.

---

## ATS Sync Engine

Scope decision: **engine + interface, with Greenhouse now live.** We built the
credential vault, the sync orchestration, and a provider adapter contract.
**Greenhouse** ships a real Harvest API client (test connection + push
candidate); **Lever, Ashby, Workable** remain clearly-marked `NOT_IMPLEMENTED`
adapters. This gives a real, testable engine and an honest contract for future
per-provider work, without shipping a fake "connected" state for the providers
that aren't built yet.

### Credential encryption at rest

`backend/src/common/crypto/credential-cipher.ts` — two pure functions,
`encryptCredential` / `decryptCredential`.

- **AES-256-GCM**, random 12-byte IV per encryption, auth tag verified on
  decrypt.
- Key is derived as `SHA-256(ATS_CREDENTIAL_KEY)` — any-length secret in, 32-byte
  key out. `resolveKey()` throws if the env var is missing/empty.
- Versioned wire format: `v1:<iv b64>:<authTag b64>:<ciphertext b64>`. Decrypt
  validates the 4-part shape and the version, and rejects tampered ciphertext via
  the GCM auth tag.
- Stored in `AtsIntegration.encryptedCredentials` (`@db.Text`, nullable). The
  plaintext token is **never** persisted or returned.

`ATS_CREDENTIAL_KEY` (see `.env.example`): generate with
`openssl rand -base64 48`. The app boots fine without it; it is only required
when an integration's credentials are actually stored/used. **Rotating it
invalidates all stored credentials** (they must be re-entered).

### Provider adapter contract

`backend/src/ats/ats-provider-client.interface.ts` defines `AtsProviderClient`:
`provider`, `testConnection()`, and `pushCandidate(payload)`.

`backend/src/ats/adapters/not-implemented.adapter.ts`:

- `abstract NotImplementedAtsAdapter` whose `testConnection`/`pushCandidate` both
  return `{ ok: false, message: "<Provider> ATS integration is not implemented
  yet…" }`. Lever/Ashby/Workable each subclass it.
- `ADAPTER_BY_PROVIDER` maps every provider to a class and is declared
  `satisfies Record<AtsProvider, …>` so adding a provider to the Prisma enum
  without an adapter is a **compile error** (exhaustiveness guard). The
  `GREENHOUSE` slot points at the real `GreenhouseAdapter` (re-exported here).
- `createAtsAdapter(provider, ctx)` is the factory the engine calls.

Implementing the remaining providers = swap their entry in `ADAPTER_BY_PROVIDER`
for a class that makes real HTTP calls (Greenhouse is the worked example);
nothing else in the engine changes.

#### Greenhouse adapter (live)

`backend/src/ats/adapters/greenhouse.adapter.ts` is a real
[Greenhouse Harvest API](https://developers.greenhouse.io/harvest.html) client.

- **Auth**: HTTP Basic with the API key as the username and an empty password —
  `Authorization: Basic base64("<apiKey>:")`.
- **Credential shape**: the stored (encrypted) blob is JSON
  `{ "apiKey": "…", "onBehalfOf": "<greenhouse user id>" }`. A bare API-key
  string is also accepted, in which case `onBehalfOf` falls back to the
  integration's recorded `externalTenantId`.
- `testConnection()` → `GET /v1/users?per_page=1`. `200` ⇒ `ok:true`; `401` ⇒
  an explicit "rejected the API key" message; any other status / network error ⇒
  `ok:false` with the status or error text. Never throws out of the engine.
- `pushCandidate(payload)` → `POST /v1/candidates` with the mandatory
  `On-Behalf-Of: <user id>` header. Greenhouse requires a name but the payload
  only carries an email, so first/last name are **derived from the email local
  part** (`jane.doe@…` → "Jane"/"Doe"; single-token local parts get a
  `(via Karworks)` last name). If `onBehalfOf` is missing it refuses early with
  a clear message (no HTTP call). After the candidate is created it makes a
  **best-effort** `POST /v1/candidates/{id}/activity_feed/notes` carrying the
  Karworks interview summary (flow id, job title, overall score, status,
  completed-at); a note failure is logged but never fails the push.
- Uses the global `fetch` (Node 20+); the spec mocks `global.fetch`.

### Sync orchestration

`AtsSyncService` (`backend/src/ats/ats-sync.service.ts`), exposed via
`AtsController` at `/recruiter/ats` (guarded by `ClerkAuthGuard` +
`RecruiterGuard` + `OrgAdminGuard`).

| Method / route | Behavior |
| --- | --- |
| `PUT :provider/credentials` → `storeCredentials` | Encrypts + upserts (`clerkOrgId_provider`), resets status to `DISCONNECTED`, clears `lastError`. Audits `ats.credentials.store`. |
| `POST :provider/test` (10/min) → `testConnection` | Loads integration (404 if none, 400 if no credentials), decrypts, runs `adapter.testConnection()`, persists `CONNECTED`/`ERROR` + `lastError`. Audits `ats.connection.test`. |
| `POST :provider/sync` (30/min) → `syncCandidate` | Builds an **org-scoped** payload from the sequential flow (candidate email, job title, overall score, status, completedAt; cross-tenant flow → 404), runs `adapter.pushCandidate()`, stamps `lastSyncAt` + status/`lastError`. Audits `ats.candidate.sync`. |

For the still-stubbed providers (Lever/Ashby/Workable), `test`/`sync` honestly
persist `ERROR` + a "not implemented" message rather than a fake success. For
Greenhouse, the same engine path persists a real `CONNECTED`/`ERROR` status from
the live Harvest call. Both are verified by the specs.

### Response safety

`toResponse` / `toAtsIntegrationResponse` expose `hasCredentials:
Boolean(encryptedCredentials)` and `lastError`, and **never** return the
ciphertext. The response DTO has no `encryptedCredentials` field.

---

## Schema changes

Additive migration `20260529120000_gdpr_anonymize_and_ats_credentials`:

```sql
ALTER TABLE "User" ADD COLUMN "anonymizedAt" TIMESTAMP(3);
ALTER TABLE "AtsIntegration"
  ADD COLUMN "encryptedCredentials" TEXT,
  ADD COLUMN "lastError" TEXT;
```

## Tests

- `credential-cipher.spec.ts` — round-trip, wire format, random IV, JSON blobs,
  missing-key throw, malformed / unknown-version / tampered / wrong-key rejects.
- `not-implemented.adapter.spec.ts` — `it.each` over the stub providers: factory
  builds the right adapter and both methods report `NOT_IMPLEMENTED`; plus a case
  asserting `GREENHOUSE` resolves to the real `GreenhouseAdapter`.
- `greenhouse.adapter.spec.ts` — mocks `global.fetch`: Basic-auth header derived
  from the key, `testConnection` 200/401/500/network/no-key paths, `pushCandidate`
  candidate-create + note (JSON creds and bare-key→`externalTenantId` fallback),
  missing-`onBehalfOf` refusal, create-failure, best-effort note that still
  succeeds, and email-local-part name derivation.
- `ats-sync.service.spec.ts` — encrypt-at-rest store, honest `ERROR` on
  test/sync (driven via the still-stubbed `LEVER` provider), 404/400 guards,
  org-scoped payload assembly, cross-tenant 404.
- `gdpr.service.spec.ts` — export relation-splitting + audit + NotFound;
  anonymize scrub map + idempotency + no-interview skip + NotFound.

> Prisma is mocked with `mockDeep<PrismaService>()` (the codebase standard) so
> nested delegates like `prisma.atsIntegration.upsert` exist on the mock; a
> shallow `mock<PrismaService>()` leaves them `undefined`.

---

## Frontend wiring

Both engines are reachable from the UI.

### ATS

- `components/recruiter/ats-integration-panel.tsx` — on `/recruiter/settings`, a
  per-provider card (Greenhouse/Lever/Ashby/Workable) with a write-only
  credential input (cleared after save; the secret is never read back), a
  **Test connection** button, a status badge, a `hasCredentials` indicator, and
  the `lastError` surface. Calls `storeAtsCredentials` / `testAtsConnection`.
- `components/recruiter/sync-to-ats-button.tsx` — on the candidate detail page
  (`/recruiter/candidates/[id]`), a **Push to ATS** action that only renders for
  providers with stored credentials. Calls `syncCandidateToAts`.
- API client: `storeAtsCredentials`, `testAtsConnection`, `syncCandidateToAts`
  in `lib/api.ts`; the `AtsIntegration` type gained `hasCredentials` +
  `lastError`. Reads still come from `/recruiter/integrations`; mutations hit the
  `/recruiter/ats` engine.

For Greenhouse, Test/Push hit the live Harvest API and surface the real result.
For Lever/Ashby/Workable, Test/Push surface the honest "not implemented yet"
message rather than a fake success.

### GDPR

- `components/account/data-privacy-card.tsx` — on `/settings` (candidate), a
  "Privacy & data" card with **Download my data** (fetches `/users/me/export`
  with the bearer token and triggers a `karworks-data-export.json` Blob
  download) and **Delete my account** (a confirm dialog requiring the user to
  type `DELETE`, then `DELETE /users/me`; on success it offers a Clerk
  `signOut`). Copy is fully localized (`settings.privacy.*` in `lib/i18n.ts`,
  EN + TR).
- API client: `downloadMyDataExport`, `deleteMyAccount` in `lib/api.ts`.
