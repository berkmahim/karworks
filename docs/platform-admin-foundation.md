# Platform Admin Foundation And Core Management

This foundation introduces a dedicated platform-operator surface at `/admin`.
It is intentionally separate from candidate and recruiter roles: a platform
admin can also be a product user, but platform access is resolved through the
`PlatformAdmin` roster or the `ADMIN_USER_IDS` break-glass environment list,
never through `User.role` or tenant organization membership.

## Data model

- `PlatformAdminRole`: `SUPER_ADMIN`, `SUPPORT`, `OPERATIONS`, and `SALES`.
- `PlatformAdminStatus`: `INVITED`, `ACTIVE`, `SUSPENDED`.
- `PlatformAdmin`: persistent admin roster keyed by platform admin `id` and
  normalized `email`; `clerkUserId` is nullable and only becomes populated
  after the invited admin completes a verified Clerk login.
- `User.status`: product account access state (`ACTIVE`/`SUSPENDED`) with
  suspension reason and platform-admin actor metadata.
- `PlatformSetting`: typed JSON key/value store for future runtime flags and
  commercial configuration.
- `RecruiterOrgSettings.status`: organization-level active/suspended control
  with reason and platform-admin actor metadata.
- `JobPosting.adminLocked`: platform-admin lock that prevents public/private
  starts even when recruiter status is otherwise open.
- `Interview.flagged` and `Interview.flagReason`: moderation markers for future
  admin interview review queues.
- `AuditLog.actorAdminId` and `AuditLog.actorEmail`: platform-admin actor
  metadata alongside the legacy `actorUserId`.

The migration is additive: `20260618100000_platform_admin_enterprise_workflow`
extends the original `20260609100000_add_platform_admin_foundation` work.

## Backend access control

`AdminAuthService.resolve(clerkUserId)` checks access in this order:

1. `ADMIN_USER_IDS` comma-separated env list. Matches are treated as
   `SUPER_ADMIN` with source `env`.
2. `PlatformAdmin` row already linked to the Clerk user id. Suspended rows are
   rejected.
3. A pending/active `PlatformAdmin` row whose normalized email matches the
   caller's primary verified Clerk email. The first successful match links the
   row by setting `clerkUserId`, moves `INVITED` to `ACTIVE`, and records
   `invitationAcceptedAt`.
4. No match returns `null`.

`PlatformAdminGuard` must run after `ClerkAuthGuard`. It attaches
`request.admin = { adminId, email, clerkUserId, role, status, source }` and
rejects non-admin callers with 403.

`@AdminRoles(...)` plus `AdminRolesGuard` protects privileged routes. Routes
without role metadata allow any platform admin; `SUPER_ADMIN` always passes
role checks.

## API surface

All routes require a Clerk bearer token and platform-admin access.

| Method           | Route                              | Purpose                                                                               | Role                                                      |
| ---------------- | ---------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `GET`            | `/admin/me`                        | Current admin context                                                                 | Any admin                                                 |
| `GET`            | `/admin/overview`                  | Platform-wide counts                                                                  | Any admin                                                 |
| `GET`            | `/admin/admins`                    | List DB invited/linked admins plus env break-glass rows                               | Any admin                                                 |
| `POST`           | `/admin/admins`                    | Invite a platform admin by email via Clerk application invitation                     | `SUPER_ADMIN`                                             |
| `PATCH`          | `/admin/admins/:adminId`           | Update role/email/status/suspension metadata                                          | `SUPER_ADMIN`                                             |
| `DELETE`         | `/admin/admins/:adminId`           | Remove database roster row                                                            | `SUPER_ADMIN`                                             |
| `GET`            | `/admin/users`                     | Search users by email/id/role with credits and usage counts                           | Any admin                                                 |
| `GET`            | `/admin/users/:userId`             | User support detail, profile signals, recent credit ledger                            | Any admin                                                 |
| `PATCH`          | `/admin/users/:userId/role`        | Change product role (`CANDIDATE`/`RECRUITER`)                                         | `SUPER_ADMIN`                                             |
| `PATCH`          | `/admin/users/:userId/status`      | Suspend/reactivate product user access                                                | `SUPER_ADMIN`                                             |
| `POST`           | `/admin/users/:userId/credits`     | Positive or negative manual credit adjustment                                         | `SUPER_ADMIN`                                             |
| `GET`            | `/admin/orgs`                      | Organization membership/settings/job-count snapshot                                   | Any admin                                                 |
| `GET`            | `/admin/orgs/:clerkOrgId`          | Organization detail and member list                                                   | Any admin                                                 |
| `PATCH`          | `/admin/orgs/:clerkOrgId/settings` | Platform-managed org status, seats, retention, transcript, export, scorecard settings | `SUPER_ADMIN`, `OPERATIONS`                               |
| `GET`            | `/admin/candidates`                | Platform-wide candidate pipeline search/detail list                                   | Any admin                                                 |
| `GET`            | `/admin/candidates/:id`            | Candidate pipeline detail                                                             | Any admin                                                 |
| `PATCH`          | `/admin/candidates/:id/review`     | Override candidate pipeline note/status                                               | `SUPER_ADMIN`, `OPERATIONS`, `SALES`                      |
| `GET`            | `/admin/recruiters`                | Recruiter account and org membership oversight                                        | Any admin                                                 |
| `PATCH`          | `/admin/jobs/:id/status`           | Force close/reopen and admin-lock jobs with reason                                    | `SUPER_ADMIN`, `OPERATIONS`                               |
| `GET`            | `/admin/audit`                     | Platform-wide audit search without tenant scoping                                     | Any admin                                                 |
| `GET`            | `/admin/settings`                  | Runtime platform settings                                                             | Any admin                                                 |
| `PUT`            | `/admin/settings/:key`             | Update a runtime platform setting                                                     | `SUPER_ADMIN`                                             |
| `GET/POST/PATCH` | `/admin/enterprise*`               | Enterprise sales/onboarding workflow                                                  | Role-specific; see `docs/platform-enterprise-workflow.md` |

The existing `/admin/coupons` controller now uses the new guard. Listing coupons
is available to any platform admin. Creating/deactivating coupons requires
`SUPER_ADMIN`; metadata updates and safe reactivation also require
`SUPER_ADMIN`.

## Core management services

`AdminService` now owns the platform support read models as well as roster
mutations. It deliberately builds admin-facing DTOs from existing product tables
instead of exposing tenant services directly:

- User list/detail combines `User`, credit account balance, recent credit
  transactions, and interview/job counts.
- User suspension is enforced by `ClerkAuthGuard` after token verification: a
  suspended local `User` row receives 403 before product controllers run.
- Credit adjustment delegates to `CreditsService.grant()` or
  `CreditsService.spend()` using `CreditTxnReason.ADMIN_ADJUSTMENT`, preserving
  the append-only ledger and balance rules.
- Organization list/detail is derived from `OrgMember`,
  `RecruiterOrgSettings`, and `JobPosting` counts. It is a support snapshot,
  not a replacement for Clerk's organization management.
- Organization suspension is enforced by `RecruiterGuard`; public/private job
  start gates also reject jobs whose owning organization is suspended.
- `AdminOperationsService` owns cross-tenant candidate, recruiter, org-settings,
  and job-lock operations so platform oversight never reuses tenant-scoped
  recruiter controller methods.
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
- `admin.user.status.update`
- `admin.org.settings.update`
- `admin.candidate.review.update`
- `admin.job.status.update`
- `admin.credits.adjust`
- `admin.enterprise.*`

Coupon writes already audit under the same tenant through `CouponsService`.
All platform-admin writes include `actorAdminId` and `actorEmail`; env
break-glass actors use `actorUserId = env:<clerkUserId>`.

## Frontend

The admin UI uses a dedicated `/admin` route group and shell:

- `app/admin/layout.tsx` calls `/admin/me`; non-admins receive `notFound()`.
- `components/admin/admin-shell.tsx` renders an English-only internal shell with
  a red/danger accent and clear access-source labeling.
- `app/admin/page.tsx` shows overview metrics.
- `app/admin/admins/page.tsx` shows the email-invite roster, status, auth link
  state, and env break-glass rows. `SUPPORT` can read; only `SUPER_ADMIN` can
  invite/update/delete rows.
- `app/admin/users/page.tsx` searches users by email/id/role, shows balances,
  status, and links to user details.
- `app/admin/users/[id]/page.tsx` shows profile context, usage counts, recent
  credit transactions, and SUPER_ADMIN-only role/status/credit controls.
- `app/admin/orgs/page.tsx` and `app/admin/orgs/[id]/page.tsx` expose
  organization membership, status, seat limits, retention, transcript/export,
  scorecard settings, and job counts.
- `app/admin/enterprise` and `app/admin/enterprise/[id]` expose enterprise
  lifecycle filters, owner assignment, task checklist, approvals, notes, org
  link, and config application.
- `app/admin/audit/page.tsx` searches the platform audit feed.
- `app/admin/config/page.tsx` toggles runtime settings such as visual affect
  analysis.
- `app/admin/coupons/page.tsx` gives platform operators a UI for listing,
  creating, updating metadata, deactivating, and reactivating coupons.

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
   `prisma.platformAdmin.create({ data: { email, clerkUserId, role: 'SUPER_ADMIN', status: 'ACTIVE' } })`.
   Takes effect on the next request — no restart — and from then on the
   roster is manageable by email invitation in the panel at `/admin/admins`.

The lockout guard refuses to delete/demote the last DB SUPER_ADMIN unless
`ADMIN_USER_IDS` is set, so keeping the env var configured in production is
the recommended safety net.
