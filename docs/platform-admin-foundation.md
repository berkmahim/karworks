# Platform Admin Foundation And Core Management

This foundation introduces a dedicated platform-operator surface at `/admin`.
It is intentionally separate from candidate and recruiter roles: a platform
admin can also be a product user, but platform access is resolved through the
`PlatformAdmin` roster or the `ADMIN_USER_IDS` break-glass environment list.

## Data model

- `PlatformAdminRole`: `SUPER_ADMIN` and `SUPPORT`.
- `PlatformAdmin`: persistent admin roster keyed by Clerk `clerkUserId`.
- `PlatformSetting`: typed JSON key/value store for future runtime flags and
  commercial configuration.
- `Interview.flagged` and `Interview.flagReason`: moderation markers for future
  admin interview review queues.

The migration is additive: `20260609100000_add_platform_admin_foundation`.

## Backend access control

`AdminAuthService.resolve(clerkUserId)` checks access in this order:

1. `ADMIN_USER_IDS` comma-separated env list. Matches are treated as
   `SUPER_ADMIN` with source `env`.
2. `PlatformAdmin` database row. The stored role is returned with source `db`.
3. No match returns `null`.

`PlatformAdminGuard` must run after `ClerkAuthGuard`. It attaches
`request.admin = { role, source }` and rejects non-admin callers with 403.

`@AdminRoles(...)` plus `AdminRolesGuard` protects privileged routes. Routes
without role metadata allow any platform admin; `SUPER_ADMIN` always passes
role checks.

## API surface

All routes require a Clerk bearer token and platform-admin access.

| Method | Route | Purpose | Role |
| --- | --- | --- | --- |
| `GET` | `/admin/me` | Current admin context | Any admin |
| `GET` | `/admin/overview` | Platform-wide counts | Any admin |
| `GET` | `/admin/admins` | List database-backed admins | Any admin |
| `POST` | `/admin/admins` | Grant persistent admin access | `SUPER_ADMIN` |
| `PATCH` | `/admin/admins/:clerkUserId` | Update role/email | `SUPER_ADMIN` |
| `DELETE` | `/admin/admins/:clerkUserId` | Remove database roster row | `SUPER_ADMIN` |
| `GET` | `/admin/users` | Search users by email/id/role with credits and usage counts | Any admin |
| `GET` | `/admin/users/:userId` | User support detail, profile signals, recent credit ledger | Any admin |
| `PATCH` | `/admin/users/:userId/role` | Change product role (`CANDIDATE`/`RECRUITER`) | `SUPER_ADMIN` |
| `POST` | `/admin/users/:userId/credits` | Positive or negative manual credit adjustment | `SUPER_ADMIN` |
| `GET` | `/admin/orgs` | Organization membership/settings/job-count snapshot | Any admin |
| `GET` | `/admin/orgs/:clerkOrgId` | Organization detail and member list | Any admin |
| `GET` | `/admin/audit` | Platform-wide audit search without tenant scoping | Any admin |
| `GET` | `/admin/settings` | Runtime platform settings | Any admin |
| `PUT` | `/admin/settings/:key` | Update a runtime platform setting | `SUPER_ADMIN` |

The existing `/admin/coupons` controller now uses the new guard. Listing coupons
is available to any platform admin. Creating/deactivating coupons requires
`SUPER_ADMIN`.

## Core management services

`AdminService` now owns the platform support read models as well as roster
mutations. It deliberately builds admin-facing DTOs from existing product tables
instead of exposing tenant services directly:

- User list/detail combines `User`, credit account balance, recent credit
  transactions, and interview/job counts.
- Credit adjustment delegates to `CreditsService.grant()` or
  `CreditsService.spend()` using `CreditTxnReason.ADMIN_ADJUSTMENT`, preserving
  the append-only ledger and balance rules.
- Organization list/detail is derived from `OrgMember`,
  `RecruiterOrgSettings`, and `JobPosting` counts. It is a support snapshot,
  not a replacement for Clerk's organization management.
- Platform audit search uses the same `AuditLogRowDto` shape as recruiter audit
  views, but intentionally does not filter by one org.

`PlatformSettingsService` is the typed runtime-config layer over
`PlatformSetting`. Product code reads typed methods such as
`isVisualAffectEnabled()` while the admin Config page lists and updates the
effective values. DB overrides win over env/default values; unknown keys are
rejected at the controller boundary.

## Audit behavior

Roster mutations write audit events under the synthetic `platform` tenant:

- `admin.roster.create`
- `admin.roster.update`
- `admin.roster.delete`
- `admin.user.role.update`
- `admin.credits.adjust`

Coupon writes already audit under the same tenant through `CouponsService`.

## Frontend

The admin UI uses a dedicated `/admin` route group and shell:

- `app/admin/layout.tsx` calls `/admin/me`; non-admins receive `notFound()`.
- `components/admin/admin-shell.tsx` renders an English-only internal shell with
  a red/danger accent and clear access-source labeling.
- `app/admin/page.tsx` shows overview metrics.
- `app/admin/admins/page.tsx` shows the roster. `SUPPORT` can read; only
  `SUPER_ADMIN` can create/update/delete rows.
- `app/admin/users/page.tsx` searches users by email/id/role, shows balances,
  and links to user details.
- `app/admin/users/[id]/page.tsx` shows profile context, usage counts, recent
  credit transactions, and SUPER_ADMIN-only role/credit controls.
- `app/admin/orgs/page.tsx` and `app/admin/orgs/[id]/page.tsx` expose
  organization membership, seat limits, retention settings, and job counts.
- `app/admin/audit/page.tsx` searches the platform audit feed.
- `app/admin/config/page.tsx` toggles runtime settings such as visual affect
  analysis.
- `app/admin/coupons/page.tsx` gives platform operators a UI for listing,
  creating, and deactivating coupons.

`ADMIN_USER_IDS` users are not editable in the roster because they are not
database rows. Use the roster for normal operator lifecycle management after
the first break-glass login.

## Follow-up phases

The foundation and core support suite still stop before the full A-Z admin
console. The next admin phases can build on the same guard and shell:

- GDPR/anonymization actions and read-only view-as.
- Deeper organization governance, billing plan controls, and seat enforcement.
- Moderation queues for flagged interviews and report disputes.
- System-health, queue/retry, provider-status, and incident dashboards.
- Content/catalog management for question banks, generated coding problems, and
  homepage/configurable copy.

## Bootstrapping the first admin

A fresh deployment has **no admins**: the `PlatformAdmin` table starts empty
and `ADMIN_USER_IDS` is unset, so `/admin` returns not-found for everyone.
Two ways in (use either; both resolve to SUPER_ADMIN):

1. **Env break-glass** — set `ADMIN_USER_IDS=<clerkUserId>[,...]` in
   `backend/.env` and restart the backend. Env admins survive a wiped table
   but can only be changed by editing the env var.
2. **Seed a DB row** — insert a `PlatformAdmin` row (e.g. via Prisma):
   `prisma.platformAdmin.create({ data: { clerkUserId, role: 'SUPER_ADMIN', email } })`.
   Takes effect on the next request — no restart — and from then on the
   roster is manageable in the panel at `/admin/admins`.

The lockout guard refuses to delete/demote the last DB SUPER_ADMIN unless
`ADMIN_USER_IDS` is set, so keeping the env var configured in production is
the recommended safety net.
