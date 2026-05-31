# Realtime Notifications

Karworks now uses an authenticated Socket.IO channel for low-latency notification updates. REST endpoints remain the source of truth and the frontend keeps an initial fetch plus a slow safety poll so dropped sockets cannot freeze the header badge.

## Backend

`NotificationsGateway` exposes the `/realtime` namespace. Clients pass a Clerk JWT in `handshake.auth.token`; the gateway verifies it with Clerk, joins `user:<clerkUserId>`, and joins `org:<clerkOrgId>` when the token has an active organization.

Events emitted today:

- `notification:new` — a newly persisted notification DTO.
- `notification:unread` — the current unread-count DTO.
- `interview:status` — reserved for live evaluation/interview status fan-out.

`NotificationsService.notify()` persists the notification, calculates unread count, and emits both notification events. Persistence is still best-effort and errors are logged without breaking the producer flow.

## Redis Fan-Out

`RedisIoAdapter` enables the Socket.IO Redis adapter when `REDIS_URL` is set. If Redis is missing or unreachable at boot, the app falls back to the default in-memory adapter, which is correct for local development and single-node deployments.

Multi-instance production deployments should set `REDIS_URL` so events emitted on one API instance reach sockets connected to another.

## Frontend

`RealtimeProvider` owns a single authenticated socket connection under the root layout. `NotificationBell` subscribes to notification events, updates the list/badge immediately, and keeps a five-minute safety poll as a recovery path.

## Tests

Gateway tests cover successful Clerk auth and room joins, missing/invalid token disconnects, and emitted notification/unread events. Service tests cover realtime emission after persistence.
