# Platform Enterprise Workflow

Enterprise customers often need manual sales qualification, contracting,
onboarding, approvals, configuration, and support handoff before their Clerk
organization is fully usable. This workflow keeps that work in platform-admin
models instead of overloading recruiter/org-scoped product tables.

## Data model

- `EnterpriseAccount`: company, lifecycle status, optional owner admin,
  optional `clerkOrgId`, primary contact, notes, and desired org configuration.
  It can exist before a Clerk organization exists.
- `EnterpriseTask`: checklist items for sales/onboarding/support work, with
  status, due date, assignee admin id, and completed timestamp.
- `EnterpriseApproval`: manual approvals for discounts, contract exceptions,
  data-retention changes, or support commitments.
- `EnterpriseActivity`: append-only timeline entries for notes, status changes,
  task updates, approval decisions, org linkage, and config application.

Lifecycle statuses:

`LEAD -> QUALIFIED -> PROPOSAL -> CONTRACTING -> ONBOARDING -> ACTIVE`

Terminal/side states are `PAUSED`, `CLOSED_LOST`, and `CHURNED`. The service
validates transitions so operators cannot jump directly from `LEAD` to
`ACTIVE` without the contracting/onboarding path.

## Roles

- `SALES`: create enterprise leads and manage lead/proposal/contracting fields.
  Sales cannot apply onboarding configuration or link organizations.
- `OPERATIONS`: manage onboarding/active states, desired org configuration,
  organization linking, approvals, and config application.
- `SUPER_ADMIN`: all enterprise actions.
- `SUPPORT`: read workflow detail and add notes, but cannot change lifecycle or
  configuration.

These restrictions live in `EnterpriseService` in addition to route-level
`@AdminRoles(...)` guards. Backend authorization is authoritative; frontend
controls only hide/disable obvious disallowed actions.

## API

All routes require Clerk auth plus `PlatformAdminGuard`.

| Method  | Route                                                  | Purpose                                                 |
| ------- | ------------------------------------------------------ | ------------------------------------------------------- |
| `GET`   | `/admin/enterprise`                                    | List accounts with status/search filters                |
| `POST`  | `/admin/enterprise`                                    | Create lead/account (`SALES`, `SUPER_ADMIN`)            |
| `GET`   | `/admin/enterprise/:id`                                | Detail with tasks, approvals, activity                  |
| `PATCH` | `/admin/enterprise/:id`                                | Update lifecycle, owner, contact, notes, desired config |
| `POST`  | `/admin/enterprise/:id/tasks`                          | Create checklist task                                   |
| `PATCH` | `/admin/enterprise/:id/tasks/:taskId`                  | Update task/status                                      |
| `POST`  | `/admin/enterprise/:id/approvals`                      | Request approval                                        |
| `PATCH` | `/admin/enterprise/:id/approvals/:approvalId/decision` | Approve/reject/cancel (`OPERATIONS`, `SUPER_ADMIN`)     |
| `POST`  | `/admin/enterprise/:id/activities`                     | Add note                                                |
| `POST`  | `/admin/enterprise/:id/link-org`                       | Link Clerk organization (`OPERATIONS`, `SUPER_ADMIN`)   |
| `POST`  | `/admin/enterprise/:id/apply-config`                   | Apply desired config to `RecruiterOrgSettings`          |

## Configuration application

Desired configuration is stored on the enterprise account first:

- `desiredSeatLimit`
- `desiredRetentionDays`
- `desiredTranscriptVisibility`
- `desiredExportEnabled`
- `desiredRequireScorecard`

After `clerkOrgId` is linked, `apply-config` upserts
`RecruiterOrgSettings` for that organization. Existing settings are updated
only for desired fields that are present, preserving unrelated tenant settings.
The operation writes both an `EnterpriseActivity` and an `AuditLog` entry.

## Frontend

- `/admin/enterprise`: list with lifecycle/search filters and a sales lead
  creation form.
- `/admin/enterprise/[id]`: account workflow panel with lifecycle/contact/config
  form, task checklist, approvals, notes, organization link, and apply-config
  action.

The admin shell exposes Enterprise as a first-class navigation item because it
is operational work, not a recruiter tenant feature.

## Audit and supportability

Every write records the platform-admin actor using `actorAdminId`/`actorEmail`
and the synthetic `platform` tenant. The activity timeline is account-local and
optimized for operator handoff; `AuditLog` remains the compliance-grade
platform-wide record.

## Tests

Coverage added in:

- `enterprise.service.spec.ts`: creation, role restrictions, lifecycle
  transition validation, approval decisions, organization link/config behavior.
- `admin-operations.service.spec.ts`: cross-tenant candidate/org/job oversight.
- `frontend/__tests__/lib/api.test.ts`: typed Enterprise/admin operation API
  clients.
