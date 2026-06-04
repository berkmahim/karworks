# Onboarding — Interactive Spotlight Tour

A role-aware first-run tour that highlights real UI elements ("this is Start Interview, click here to…") so new recruiters and candidates learn **what they can do and where**. Built on [driver.js](https://driverjs.com). Fully EN/TR. Auto-runs once for new users, replayable anytime, and remembers "seen/dismissed" **cross-device** on the backend.

## Behaviour

- **Auto-run:** on the dashboard, if the user has never completed or dismissed the tour (per the server-fetched state), it starts ~0.6s after paint.
- **Replay:** a compass "Take a tour" button in the top header restarts it for either role, regardless of saved state.
- **Persistence:** finishing the last step records `completed`; closing/skipping earlier records `dismissed`. Either prevents future auto-runs on every device.
- **Robust:** steps whose anchor isn't in the DOM are skipped at runtime, so a conditionally-rendered control never breaks the tour. If no anchors are present, the tour simply doesn't start.

## Steps (anchored to the persistent sidebar nav + header)

| Role | Steps (anchor → meaning) |
|---|---|
| Candidate | welcome (centered) · `start-interview` · `nav-growth` · `nav-cv` · `nav-history` · `nav-settings` |
| Recruiter | welcome (centered) · `org-switcher` · `nav-jobs` · `nav-candidates` · `nav-templates` · `nav-team` |

Anchoring on the always-present sidebar/header (not page-specific CTAs) keeps the tour single-page and resilient while still teaching "where to go."

## Backend (cross-device state)

- `User.onboarding Json?` — `{ completedAt?: string|null, dismissedAt?: string|null }` (migration `20260601100000_add_user_onboarding`). Null/absent ⇒ never seen.
- `UsersService.getOnboarding` / `updateOnboarding` (stamps `completedAt`/`dismissedAt` = now; omitted flags untouched).
- `GET /users/me/onboarding`, `PATCH /users/me/onboarding` (`UpdateOnboardingDto { completed?, dismissed? }`) — `ClerkAuthGuard`, self-scoped to `req.auth.sub` (no `:id` ⇒ no cross-account surface).
- GDPR: non-PII; included in the user-data export automatically, nothing to scrub on anonymize.

## Frontend

- `lib/onboarding-steps.ts` — pure role → ordered `{ target, titleKey, descKey }[]` (i18n keys only).
- `components/onboarding/onboarding-provider.tsx` — `OnboardingProvider` (auto-run + persistence, dynamic `import("driver.js")` so it never SSRs) + `useOnboardingTour()` exposing `start()`.
- Mounted in both shells (`app/(app)/layout.tsx`, `app/recruiter/layout.tsx`), which fetch the initial state server-side and pass it in (no flash).
- `lib/api.ts` — `fetchOnboarding`, `updateOnboarding` (best-effort, never throw).
- i18n — `onboarding.*` keys in both `dictionaries.en` and `dictionaries.tr` (`lib/i18n.ts`); copy re-localizes live when the language toggles.
- Theme — `.driver-popover.driverjs-theme` rules in `app/globals.css` map driver.js to the app's popover/border/primary tokens for dark + light.

## Re-triggering after a redesign

The state is a JSON blob; to force the tour to re-run for everyone after a major UI change, add a `version` field to the stored state + a frontend constant and gate auto-run on a version mismatch (left out of v1 to keep it simple).
