# Credits & Coupons

A credit wallet that meters AI/compute actions, plus a secure coupon system to grant credits. Payments are on hold; credits come from a signup grant + coupons. Designed so a Stripe top-up drops in later without touching call sites.

## Data model (`prisma/schema.prisma`)

- `CreditAccount { userId @unique, balance, stripeCustomerId?, … }` — one wallet per user. `balance` is the cached running total; `stripeCustomerId` is the reserved Stripe hook.
- `CreditTransaction { accountId, amount (signed), reason, balanceAfter, referenceType?, referenceId?, idempotencyKey? @unique, metadata?, … }` — **append-only** ledger (source of truth). `idempotencyKey` makes retries / future Stripe webhook re-deliveries no-ops.
- `Coupon { code @unique, credits, maxRedemptions?, redemptionCount, expiresAt?, active, … }`.
- `CouponRedemption { couponId, userId, creditsGranted, @@unique([couponId, userId]) }` — the composite unique is the core anti-double-redeem guard.

Migration: `20260604215608_add_credits_and_coupons` (additive — it also reconciled some pre-existing schema↔migration drift).

## Credits (`src/credits/`)

`CreditsService` — all mutations accept an optional `tx?: Prisma.TransactionClient` so a charge composes atomically with the work it pays for.

- `getOrCreateAccount(userId)` — lazy-create; grants `SIGNUP_GRANT_CREDITS` (50) on first creation. Race-safe (catches P2002 → reads the winner). It first verifies a `User` row exists and returns a controlled 404 when the caller is an auth-only platform admin or otherwise not synced; this prevents raw `CreditAccount_userId_fkey` Prisma errors.
- `spend(userId, amount, opts, tx?)` — atomic conditional decrement (`updateMany … where balance >= amount`); **0 rows ⇒ `InsufficientCreditsException` (HTTP 402)**. Idempotent via `idempotencyKey`.
- `grant(userId, amount, opts, tx?)` — increment + ledger row. Single entry point for signup, coupons, and future Stripe.
- `listTransactions` — cursor-paginated ledger for the billing UI.
- Costs live in `credit-costs.ts` (`CREDIT_COSTS`, `SIGNUP_GRANT_CREDITS`) — the tweakable knobs.

### What charges (and what doesn't)

| Action                                                                                      | Cost | Notes                                                                                                  |
| ------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------ |
| Single interview — technical / HR / behavioural / live-coding (`interviews.service.create`) | 1    | Billed once at start (live-coding is **not** per code run). Skipped for recruiter flows (`jobId` set). |
| Self-serve sequential pipeline                                                              | 3    | `chargeCredits` flag — **off** for recruiter magic-link flows (`createFromJob`).                       |
| CV deep analysis / regenerate                                                               | 1    | `users.service.doAnalyzeCv` (the single funnel).                                                       |
| Recruiter copilot summary / shortlist (the "any other feature" rate)                        | 1    | Charged to the **recruiter's** own balance, only when it actually generates (cache hits are free).     |

Rule of thumb: **recruiter magic-link flows never bill the candidate** (the company is screening them); charges compose into the action's own transaction so a failure refunds automatically. Coding runs/submits are **free** — the live-coding interview is billed once when it starts.

Endpoints (`/credits`, `ClerkAuthGuard`, self-scoped): `GET /credits/balance`, `GET /credits/transactions`.

## Coupons (`src/coupons/`) — security

`CouponsService.redeem(userId, code)` runs entirely in one `$transaction`:

1. **Atomic claim** via raw SQL (`UPDATE … SET redemptionCount = redemptionCount + 1 WHERE code … AND (maxRedemptions IS NULL OR redemptionCount < maxRedemptions) AND not-expired AND active`). Raw SQL because Prisma's `where` can't compare two columns. 0 rows ⇒ generic `400 "not valid"`.
2. **Per-user uniqueness** — `couponRedemption.create`; P2002 ⇒ `409 "already redeemed"` (rolls back the increment).
3. **Grant** credits in the same tx.

Abuse defenses: atomic over-redeem guard (1), atomic double-redeem guard (2), **hard rate limit** (`@Throttle 5/min`), **generic errors** for any non-user-specific failure (no validity oracle), **high-entropy generated codes** (12-char base32, no modulo bias), single-transaction integrity, and audit on every redeem/create/update/deactivate.

Endpoints:

- `POST /coupons/redeem` (`ClerkAuthGuard`, throttled).
- `GET /admin/coupons` (`ClerkAuthGuard + PlatformAdminGuard`; any platform admin can read).
- `POST /admin/coupons` (`SUPER_ADMIN`; creates codes only from the platform-admin console).
- `PATCH /admin/coupons/:id` (`SUPER_ADMIN`; updates metadata, redemption cap, active state).
- `DELETE /admin/coupons/:id` (`SUPER_ADMIN`; deactivates without deleting history).

Coupon creation/management deliberately does **not** exist on organization-admin
or recruiter routes. Coupon writes use the platform tenant in `AuditLog` and
include `actorAdminId`/`actorEmail`, so the operator identity is independent
from product `User` rows.

## Frontend

- `CreditsProvider` / `useCredits()` — live balance for the header chip; seeded server-side, refreshes on focus and after redeem.
- Header chip shows the balance on both shells, linking to `/billing` (candidate) / `/recruiter/settings` (recruiter).
- `CreditsPanel` (shared) — balance, redeem form, ledger history, and a disabled "Buy credits — coming soon" CTA. Used by the billing page + recruiter settings.
- 402 `INSUFFICIENT_CREDITS` surfaces an "out of credits — redeem a coupon" prompt (`isInsufficientCreditsError`).
- EN/TR `credits.*` keys.

## Stripe-readiness (later, payments on hold)

A future Stripe webhook calls `grant(userId, credits, { reason: STRIPE_PURCHASE, referenceId: paymentIntentId, idempotencyKey: stripeEventId })` — webhook idempotency is already covered by the unique `idempotencyKey`. `CreditAccount.stripeCustomerId` is reserved; credits are integer units decoupled from currency. The billing page already has the disabled purchase CTA.

## GDPR

`CreditAccount` (+ its ledger) and `CouponRedemption` are included in the self-service data export (`gdpr.service.exportUserData`). They carry no free-text PII (amounts/timestamps), so anonymize leaves the financial records intact per the existing soft-delete policy.

## Env

`CLERK_SECRET_KEY` is required for normal platform-admin authentication.
`ADMIN_USER_IDS` remains a break-glass platform admin allow-list; it no longer
acts as a coupon-specific minting switch.
