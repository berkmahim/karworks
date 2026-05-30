# Recruiter Email Templates

## Purpose

Email templates give recruiters an org-scoped library of reusable candidate
communication copy. The first supported runtime use is bulk interview invites:
when an organization marks an `INVITE` template as default and a recruiter sends
bulk invites without overriding the subject or message, Karworks renders the
template per candidate and sends that copy through the existing
`RecruiterCommunication` + `EmailService` pipeline.

Templates contain recruiter-authored copy only, not candidate private data, so
the API is guarded with `ClerkAuthGuard` + `RecruiterGuard` and does not require
`OrgAdminGuard`.

## Data Shape

### `EmailTemplate`

| Field | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `clerkOrgId` | string | Tenant key, always session-derived |
| `createdByUserId` | string | Session-derived creator |
| `type` | `RecruiterCommunicationType` | `INVITE`, `REMINDER`, `ADVANCE`, `REJECT`, or `CUSTOM` |
| `name` | string | Recruiter-facing label |
| `subject` | string | Plain-text subject, supports tokens |
| `body` | text | Plain-text body, supports tokens |
| `isDefault` | boolean | Service-enforced default for `(org, type)` |
| `createdAt`/`updatedAt` | DateTime | Standard timestamps |

Migration: `20260529150000_add_email_templates` creates the table and
`EmailTemplate_clerkOrgId_type_idx`. The default uniqueness rule is enforced in
service transactions rather than a partial unique index so deleting the current
default is allowed and send paths can fall back cleanly.

## Token Contract

`subject` and `body` support simple `{{token}}` substitution. Unknown tokens are
rendered as an empty string so candidates never see raw template syntax.

Current invite tokens:

| Token | Value |
| --- | --- |
| `{{jobTitle}}` | The posting title |
| `{{candidateEmail}}` | The recipient email for this rendered send |
| `{{link}}` | The public job interview setup link |

The transport remains plain text. HTML email is intentionally out of scope for
this feature.

## API

All routes are under `EmailTemplatesController`
(`/recruiter/email-templates`) and are org-scoped.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/` | `CreateEmailTemplateDto` | `EmailTemplateResponseDto` |
| GET | `/` | - | `EmailTemplateResponseDto[]` |
| GET | `/:id` | - | `EmailTemplateResponseDto` |
| PATCH | `/:id` | `UpdateEmailTemplateDto` | `EmailTemplateResponseDto` |
| DELETE | `/:id` | - | 204 |

Cross-tenant access always returns 404 via `getOwnedOrThrow`; we never confirm a
template exists in another organization.

## Service Logic

`EmailTemplatesService` owns CRUD, rendering, and the default invariant:

- `create` trims copy, derives `clerkOrgId` and `createdByUserId` from the
  session, and audits `email.template.create`.
- `update` treats `type` as immutable. Setting `isDefault=true` unsets sibling
  defaults for the same `(clerkOrgId, type)` inside the same transaction before
  updating the row.
- `remove` hard-deletes an org-owned template and audits
  `email.template.delete`.
- `getDefaultForType` returns the current default template for send paths.
- `render` replaces `{{key}}` tokens in both subject and body using a small
  documented variable map. Repeated tokens are supported.

Writes are audited fire-and-forget through `AuditService.record`; email sending
still flows through `JobsService.sendCandidateCommunication`, which persists the
`RecruiterCommunication` row before calling `EmailService.send`.

## Invite Fallback Order

Bulk invites use the following precedence per field:

1. Explicit subject/message from the recruiter request.
2. The organization's default `INVITE` template, rendered per candidate.
3. The original hardcoded Karworks invite copy.

This keeps existing behavior unchanged for organizations that have not created a
default template.

## Frontend

`/recruiter/templates` now has a third tab in `TemplatesManager`:

- **Job templates**
- **Question bank**
- **Email templates**

The email tab lists all templates, marks default templates, and provides
create/edit/delete dialogs. The editor captures purpose, name, subject, body,
and default status, shows the supported token hints, and renders a live preview
using sample candidate/job values.

Typed API clients live in `frontend/lib/api.ts`, and writes go through
`frontend/app/actions/templates.ts` so the Clerk token stays server-side for
mutations and `/recruiter/templates` is revalidated after changes.

## Future Use

- Add template pickers to one-off reminder, advance, reject, and custom
  communication flows.
- Add per-template send metrics.
- Add HTML email support by extending `EmailService.SendEmailInput` and the
  Resend/SMTP transports.
