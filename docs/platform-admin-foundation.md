# Platform Admin Foundation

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

The existing `/admin/coupons` controller now uses the new guard. Listing coupons
is available to any platform admin. Creating/deactivating coupons requires
`SUPER_ADMIN`.

## Audit behavior

Roster mutations write audit events under the synthetic `platform` tenant:

- `admin.roster.create`
- `admin.roster.update`
- `admin.roster.delete`

Coupon writes already audit under the same tenant through `CouponsService`.

## Frontend

The admin UI uses a dedicated `/admin` route group and shell:

- `app/admin/layout.tsx` calls `/admin/me`; non-admins receive `notFound()`.
- `components/admin/admin-shell.tsx` renders an English-only internal shell with
  a red/danger accent and clear access-source labeling.
- `app/admin/page.tsx` shows overview metrics.
- `app/admin/admins/page.tsx` shows the roster. `SUPPORT` can read; only
  `SUPER_ADMIN` can create/update/delete rows.

`ADMIN_USER_IDS` users are not editable in the roster because they are not
database rows. Use the roster for normal operator lifecycle management after
the first break-glass login.

## Follow-up phases

This foundation intentionally stops before the full A-Z admin suite. The next
admin phases can build on the same guard and shell:

- User search/detail, role changes, GDPR actions, and read-only view-as.
- Organization/member views and seat/governance controls.
- Credit adjustments and full coupon management UI.
- Platform-wide analytics and audit log.
- Runtime config/content management backed by `PlatformSetting`.
- Interview moderation and system-health/requeue tools.
