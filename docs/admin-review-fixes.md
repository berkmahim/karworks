# Admin Console — Review-Fix Hardening Pass

This document covers six fixes applied to the platform-admin console after a
code review of the initial implementation. They harden access control, make
hidden state visible, and wire up two pieces of schema that were defined but
never used. Everything here is additive — no breaking changes to existing
admin routes.

---

## 1. Last-super-admin / self-lockout protection (🔴 HIGH)

**Problem:** an operator could delete or demote the only remaining
`SUPER_ADMIN`, locking everyone out of privileged admin actions with no
recovery path (short of editing the database).

**Fix:** `AdminService.assertNotLastSuperAdmin(excludeClerkUserId)` guards both
`removeAdmin()` and `updateAdmin()` (the latter only when the update would drop
the `SUPER_ADMIN` role).

```ts
private async assertNotLastSuperAdmin(excludeClerkUserId: string): Promise<void> {
  // ADMIN_USER_IDS is an always-available break-glass bootstrap, so if it is
  // set the panel can never be fully locked out — allow the change.
  if (this.adminAuth.envAdminIds().length > 0) return;

  const otherSuperAdmins = await this.prisma.platformAdmin.count({
    where: {
      role: PlatformAdminRole.SUPER_ADMIN,
      NOT: { clerkUserId: excludeClerkUserId },
    },
  });
  if (otherSuperAdmins === 0) {
    throw new BadRequestException(
      'Cannot remove or demote the last super admin. Promote another super ' +
        'admin first, or set ADMIN_USER_IDS.',
    );
  }
}
```

**Rule:** the operation is allowed when **either** `ADMIN_USER_IDS` is configured
(break-glass access survives) **or** at least one other DB-backed `SUPER_ADMIN`
remains. Otherwise it returns `400`.

---

## 2. Env-bootstrap admin visibility (🟠 MED)

**Problem:** admins granted via the `ADMIN_USER_IDS` env list were fully
functional but invisible in the roster, so an operator couldn't see who had
break-glass `SUPER_ADMIN` access.

**Fix:**
- `AdminAuthService` exposes `envAdminIds()` (public) and
  `isEnvAdmin(clerkUserId)`.
- `AdminService.listAdmins()` returns `[...envAdmins, ...dbAdmins]`, where each
  env admin is a synthetic, read-only row: `{ id: null, source: 'env', role:
  SUPER_ADMIN, createdAt: null, updatedAt: null }`.
- `PlatformAdminResponseDto` gained `source: 'db' | 'env'` and made
  `id`/`createdAt`/`updatedAt` nullable (env rows have no DB record).
- `createAdmin()` throws `ConflictException` if the target clerk id is already
  an env admin (can't double-grant).
- Frontend roster shows an **“env”** badge on env rows and disables
  edit/delete on them (`admin.source === 'env'`), with null-safe date rendering.

Env admins are configuration, not data — they can only be changed by editing
`ADMIN_USER_IDS`, never through the roster API.

---

## 3. Runtime platform settings — un-deading `PlatformSetting` (🟠 MED)

**Problem:** the `PlatformSetting` model existed but nothing read or wrote it;
the visual-affect feature flag was a static env/constant read
(`common/config/feature-flags.ts`) that required a redeploy to change.

**Fix:** new **`PlatformSettingsService`** — a small typed registry that overlays
a DB override on top of the env/constant default.

| Member | Purpose |
| --- | --- |
| `SETTINGS` | Registry of known keys. Currently `visualAffectEnabled` (boolean, default = `envVisualAffectEnabled()`). |
| `getBool(key)` | Effective boolean value: DB override if present, else the env default. |
| `isVisualAffectEnabled()` | Async convenience wrapper over `getBool('visualAffectEnabled')`. |
| `list()` | `PlatformSettingView[]` — each known key with effective `value`, `type`, and an `overridden` flag. |
| `isKnownKey(key)` | Guards writes to the registry. |
| `set(key, value, updatedBy)` | Upserts a `PlatformSetting` override and returns the new view. |

**Endpoints** (`AdminSettingsController`, `/admin/settings`):
- `GET /admin/settings` — any admin; returns `PlatformSettingViewDto[]`.
- `PUT /admin/settings/:key` — `SUPER_ADMIN` only; validates `isKnownKey`,
  upserts, and audits `admin.settings.update`.

**Wiring:** `InterviewsService` and `VisualSignalsService` now inject
`PlatformSettingsService` and `await this.platformSettings.isVisualAffectEnabled()`
instead of reading the static flag, so toggling it in the panel (the other
agent's `/admin/config` page) takes effect without a redeploy. The env value
remains the default when no override row exists.

> **Behaviour change to note:** the source of truth for the visual-affect flag
> moves from env to `PlatformSetting`, with env as the fallback default.

---

## 4. Interview moderation — a writer for `Interview.flagged` (🟡 LOW)

**Problem:** `Interview.flagged` / `flagReason` were defined and the admin
overview counted `flagged: true`, but nothing ever set them, so the KPI was
permanently `0`.

**Fix:** new **`AdminModerationService`** + `AdminModerationController`.

```ts
setFlag(interviewId, flagged, reason, actorUserId): Promise<ModerationResultDto>
```

- Verifies the interview exists (`404` otherwise).
- Updates `flagged`; sets `flagReason` to the reason when flagging, clears it to
  `null` when unflagging.
- Audits `admin.moderation.flag` / `admin.moderation.unflag` under the
  `platform` tenant.
- Soft only — it never deletes interview data.

**Endpoint:** `PATCH /admin/moderation/interviews/:id/flag` — `SUPER_ADMIN`
only, throttled, body `ModerateInterviewDto { flagged: boolean; reason?: string }`.

---

## 5. Removed dead `AdminGuard` (🟡 LOW)

The old env-only `common/guards/admin.guard.ts` (and its spec) was fully
superseded by `PlatformAdminGuard` + `AdminRolesGuard` and no longer referenced.
Deleted.

---

## 6. Roster throttle + clerkUserId validation (🟡 LOW)

- `AdminsController` is now class-decorated with
  `@Throttle({ default: { limit: 30, ttl: 60_000 } })`.
- `CreatePlatformAdminDto.clerkUserId` validates with
  `@IsString() @MinLength(6) @MaxLength(120)`.

---

## Tests

- `platform-settings.service.spec.ts` — env-default fallback, DB-override
  precedence, `list()` shape, unknown-key rejection, upsert.
- `admin-moderation.service.spec.ts` — `404` on missing interview, flag persists
  reason + audits, unflag clears reason + audits.
- `admin.service.spec.ts` — env-admin surfacing, env collision rejection, and
  the last-super-admin guard (refuses delete/demote; allows when another remains
  or `ADMIN_USER_IDS` is set).

Backend: 54 suites / 513 tests, 0 lint errors. Frontend: 146 tests, 0 lint
errors. Both sides build clean.
