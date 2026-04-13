# Auth & Users Module Documentation

## Overview

This document describes the authentication strategy and the `UsersModule`, which together form the identity foundation of the platform.

---

## Authentication Strategy — Clerk

Authentication is fully delegated to [Clerk](https://clerk.com). The platform does **not** manage passwords, sessions, or tokens — Clerk does.

### How it works

```
Browser                  Clerk             NestJS Backend
  │                        │                    │
  ├─[1] Sign in ──────────►│                    │
  │                        │                    │
  │◄─[2] JWT session token─┤                    │
  │                        │                    │
  ├─[3] API request ───────────────────────────►│
  │      Authorization: Bearer <clerk-jwt>       │
  │                                              │
  │                                     ClerkAuthGuard
  │                                     verifyToken(jwt)
  │                                              │
  │                                     payload.sub = userId
  │                                     attached to request.auth
  │                                              │
  │◄─[4] Response ──────────────────────────────┤
```

### ClerkAuthGuard (`src/common/guards/clerk-auth.guard.ts`)

| Property | Detail |
|---|---|
| Implements | `CanActivate` |
| SDK method | `verifyToken(token, { secretKey })` from `@clerk/backend` |
| On success | Decodes JWT payload and attaches to `request.auth` |
| On failure | Throws `UnauthorizedException` (401) |
| Usage | `@UseGuards(ClerkAuthGuard)` on any controller or route |

**Environment variable required:** `CLERK_SECRET_KEY` (from Clerk dashboard).

---

## PrismaModule (`src/prisma/`)

### PrismaService

Extends `PrismaClient` and implements NestJS `OnModuleInit` / `OnModuleDestroy` hooks to manage the database connection lifecycle cleanly.

The module is decorated `@Global()` so `PrismaService` is available in every feature module without re-importing `PrismaModule`.

---

## UsersModule (`src/users/`)

### Responsibility

Persists Clerk user data into the platform's PostgreSQL database after the first authentication. The `User.id` is Clerk's `userId` — we never generate our own user IDs.

### Files

| File | Purpose |
|---|---|
| `users.module.ts` | NestJS module wiring |
| `users.controller.ts` | REST endpoints with full Swagger decorators |
| `users.service.ts` | Business logic — create, findOne |
| `dto/create-user.dto.ts` | Inbound DTO with class-validator + ApiProperty |
| `dto/user-response.dto.ts` | Outbound DTO — stable API contract |

### Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/users` | Bearer JWT | Register a new user after Clerk sign-up |
| `GET` | `/users/:id` | Bearer JWT | Fetch user profile by Clerk userId |

### DTOs

#### CreateUserDto

| Field | Type | Validation | Description |
|---|---|---|---|
| `id` | `string` | `@IsString()` | Clerk userId (primary key) |
| `email` | `string` | `@IsEmail()` | Verified email from Clerk |
| `role` | `UserRole` | `@IsEnum(UserRole)` | `CANDIDATE` or `RECRUITER` |

#### UserResponseDto

Mirrors the Prisma `User` model. All fields documented with `@ApiProperty()`.

---

## Database Schema

Defined in `prisma/schema.prisma`. Key design decisions:

- **`User.id`** — maps 1:1 to Clerk's `userId`. No auto-generated IDs for users.
- **`JobPosting.companyId`** — Clerk org ID or recruiter `userId`. No separate `Company` table in v1.
- **`Interview.jobId`** — optional, allowing generic (un-linked) interviews.
- **`Scorecard`** — one-to-one with `Interview` (unique constraint on `interviewId`).
- **`Scorecard.feedbackJson`** — raw JSON from the AI model; typed at the application layer via `ScorecardDto`.

### Enums

```prisma
enum UserRole        { CANDIDATE  RECRUITER }
enum InterviewStatus { PENDING  IN_PROGRESS  COMPLETED  CANCELLED }
```

---

## Frontend Auth Integration

### ClerkProvider (`app/layout.tsx`)

Wraps the entire Next.js app tree. Clerk components (`<SignIn>`, `<UserButton>`, hooks like `useUser()`) only work inside this provider.

### proxy.ts (Next.js 16 convention)

Replaces the deprecated `middleware.ts`. Uses `clerkMiddleware` + `createRouteMatcher` to protect:

- `/dashboard/**`
- `/interview/**`

Unauthenticated requests are automatically redirected to Clerk's hosted sign-in page.

**Note for Next.js 16+:** The file is `proxy.ts` with a named export `proxy`. The deprecated `export default` with `middleware.ts` still works but emits a build warning.
