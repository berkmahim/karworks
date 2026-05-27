# Pre-production Gap Closure

This milestone closes recruiter and candidate readiness gaps while deferring
full ATS sync.

## Email

`EmailService` sends through Resend first, then SMTP when `SMTP_URL` is set,
then falls back to a logged no-op. Email errors are logged and swallowed so
candidate/recruiter workflows do not fail because a mail provider is down.

Sequential interview completion now sends:

- Recruiter-flow candidate: neutral completion confirmation with no scores.
- Self-serve candidate: results-ready email linking to the sequential results
  page.
- Recruiter: existing completion notification.

## PDFs

Recruiter scorecards are rendered server-side with `@react-pdf/renderer`.
Single-candidate and bulk job exports are org-scoped through the same candidate
detail query path used by the recruiter UI.

## Mobile and Accessibility

The live interview room now requests echo cancellation, noise suppression, and
auto gain control. Voice and coding screens use larger mobile touch targets and
responsive layouts.

`eslint-plugin-jsx-a11y` is enabled with a blocking baseline for invalid ARIA
and missing alt text, plus warnings for custom interactive elements.

## Language Wiring

The account settings page now persists spoken interview language to
`User.interviewLanguage`. The ElevenLabs dynamic variables already read that
profile field, so Turkish interview preference now reaches the agent and pairs
with the Turkish terminology policy.
