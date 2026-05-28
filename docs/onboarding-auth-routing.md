# Onboarding and post-auth routing

Karworks separates sign-in routing from sign-up onboarding:

- New users finish sign-up at `/onboarding`, choose `CANDIDATE` or `RECRUITER`, and the server action writes that role to Clerk `publicMetadata.role` and the backend `User.role`.
- Existing users finish sign-in at `/auth/redirect`. This server route checks Clerk metadata first, falls back to the backend `User` row for older accounts, backfills Clerk metadata when the backend already knows the role, and redirects to `/dashboard` or `/recruiter`.
- `/onboarding` performs the same backend fallback before rendering role selection, so older users are not trapped on onboarding when Clerk metadata is missing.
- The `/sign-in` page uses a headless Clerk email/password form instead of the mounted `<SignIn />` component. The mounted component exposes Clerk's internal `/sign-in/factor-one` step for password authentication, which looked like a duplicate password prompt. The headless form submits `identifier + password` in one request and then activates the completed session.

Only accounts with no valid role in either Clerk metadata or the backend user table should see the onboarding role-selection page.
