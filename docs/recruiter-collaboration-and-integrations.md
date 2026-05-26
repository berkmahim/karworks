# Recruiter Collaboration and ATS Integration Foundation

## Candidate Collaboration

Candidate scorecards now support shared hiring-team collaboration items:

- `COMMENT` for decision context.
- `TASK` for follow-up work.
- Tasks can be marked resolved.

All items are scoped by `clerkOrgId` and `sequentialInterviewId`, and writes
emit audit events.

Endpoints:

- `GET /recruiter/candidates/:id/collaboration`
- `POST /recruiter/candidates/:id/collaboration`
- `PATCH /recruiter/candidates/collaboration/:itemId`

The recruiter candidate detail page renders a collaboration panel so teammates
can add comments/tasks next to the actual interview evidence.

## ATS Integration Foundation

`AtsIntegration` stores one integration status per organization/provider:

- Greenhouse
- Lever
- Ashby
- Workable

The model is intentionally a configuration placeholder for now; no external
ATS API calls are made yet. This gives enterprise sales and future engineering
a concrete contract for connected/disconnected/error state, external tenant
ids, last sync timestamps, and audit-backed admin changes.

Endpoints:

- `GET /recruiter/integrations`
- `PUT /recruiter/integrations` (org-admin only)

The recruiter settings page displays the provider connection states.

## Recruiter Scorecard Export

Candidate scorecards expose an `Export PDF` action that opens the browser print
dialog. The app reuses the global print stylesheet to remove navigation and app
chrome, letting teams save a clean per-candidate evidence report without adding
server-side PDF infrastructure.
