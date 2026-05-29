# Notifications Module

## Purpose

`NotificationsModule` owns the candidate in-app notification center. Other
services fan out lifecycle events to a candidate (scorecard ready, career report
ready) and the candidate reads/marks them from a header bell. It is a thin,
deterministic persistence layer — no LLM, no email (email triggers live in the
`EmailService` / sequential-interview flow).

## Schema

A single additive model plus an enum (migration
`20260529130000_add_notifications`):

```prisma
enum NotificationType {
  EVALUATION_READY
  GLOBAL_REPORT_READY
  SKILL_MILESTONE
  DAILY_CHALLENGE
  GENERIC
}

model Notification {
  id        String           @id @default(uuid())
  userId    String
  type      NotificationType @default(GENERIC)
  title     String
  body      String           @db.Text
  link      String?
  readAt    DateTime?
  createdAt DateTime         @default(now())
  user      User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId, createdAt])
  @@index([userId, readAt])
}
```

`readAt` doubles as the read flag (`read = readAt !== null`). Rows cascade-delete
with the owning user, which keeps GDPR anonymization simple.

## API Surface

All routes are protected by `ClerkAuthGuard` and scoped to the authenticated
Clerk subject (`req.auth.sub`). A candidate can never read or mutate another
candidate's notifications.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/notifications` | List newest-first. Optional `unreadOnly` and `limit` (1–100, default 30). |
| `GET` | `/notifications/unread-count` | `{ unread }` for the header badge. |
| `PATCH` | `/notifications/:id/read` | Mark one read (idempotent; 404 on foreign/missing id). |
| `POST` | `/notifications/read-all` | Mark every unread row read; returns `{ updated }`. |

## Service Contract

`NotificationsService` exports `CreateNotificationInput { userId, type, title,
body, link? }` and is exported from the module so producers can inject it.

- `notify(input)` — **best-effort** create. Notification delivery is a side
  effect of other flows (evaluation completion, report generation) and must
  never break the originating transaction, so every failure is caught, logged
  via `Logger.warn`, and returns `null` instead of throwing.
- `list(userId, { unreadOnly?, limit? })` — newest-first, limit clamped to
  `[1, 100]`.
- `unreadCount(userId)` / `markRead(userId, id)` / `markAllRead(userId)`.

## Producers (fan-out points)

The module is imported (and its service injected) by:

- `InterviewsService.runAndPersistEvaluation` — fires `EVALUATION_READY` with a
  deep link to `/interview/:id/results` **only for self-practice runs**
  (`jobId` null). Recruiter-flow runs are owned by the recruiter, so the
  candidate is not notified of a score (mirrors the neutral candidate email the
  sequential flow sends).
- `CompositeService.generateGlobalReport` — fires `GLOBAL_REPORT_READY` linking
  to `/reports/global`.

Producers depend on `NotificationsModule` exporting the service; the module
itself only imports the global `PrismaModule`, so there is no circular
dependency.

## Frontend Consumption

- `components/layout/notification-bell.tsx` — header bell. Polls
  `/notifications/unread-count` every 60s for the badge, loads the list on open,
  and supports mark-one (optimistic, then deep-links) and mark-all-read. Closes
  on outside click / Escape.
- Typed clients in `frontend/lib/api.ts`: `fetchNotifications`,
  `fetchUnreadNotificationCount`, `markNotificationRead`,
  `markAllNotificationsRead`.

## Test Coverage

- `backend/src/notifications/notifications.service.spec.ts` — best-effort create
  (including swallowed errors), list filtering/clamping/mapping, unread count,
  idempotent + ownership-scoped mark-read, and mark-all.
- Producer specs assert the fan-out: `interviews.service.spec.ts` (fires for
  self-practice, skips for recruiter flow) and `composite.service.spec.ts`
  (fires `GLOBAL_REPORT_READY`).
- `frontend/__tests__/lib/api.test.ts` covers all four typed clients.
