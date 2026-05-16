# RFC: Recruiter Dashboard (Deferred from "Section 3" delivery)

**Status:** Draft — not yet implemented.
**Author context:** Captured during the section-1/2/3 delivery that shipped
AI code review, hint button, multi-problem coding, paste-event logging,
and stage comparison. The recruiter dashboard was deferred because the
data-permission + sharing semantics need design before code lands.

## Why deferred

Item 3.2 from the development-suggestions list was a 2-week feature. Three
problems sit between us and shipping it:

1. **Data permissions are a one-way door.** Once a recruiter sees a
   candidate's submission history, "who can see what" becomes the most
   sensitive surface in the product. Getting it wrong leaks candidate
   data; getting it overly conservative makes the product useless to
   recruiters. We need a deliberate design.
2. **The JobPosting model is unused today.** Wiring recruiters means
   activating that model + every dormant relation around it. That
   touches `User.role`, the auth guard, dashboards, sharing.
3. **A payment story sits behind it.** Recruiters are the buyers; the
   feature only earns its keep if there's a path to money. Shipping
   without it means another rewrite later.

This RFC captures the decisions we need to make and the rough shape of
the work so the next attempt isn't from scratch.

## Product surface (one paragraph)

A recruiter posts a job. Candidates apply by completing a sequential
pipeline tied to that job. The recruiter sees a leaderboard of completed
candidates with combined scores, individual stage scorecards, replays,
and the anti-cheat behaviour-event signals — gated by the candidate's
own permission to share. Recruiters can filter by score, seniority, and
the JD's required topics.

## Data-permission decisions (the hard part)

Three independent toggles need owners + UX:

### 1. Per-candidate "include me in this recruiter's pipeline?"
Default = opt-in, not opt-out. Candidates explicitly choose to apply to
a JD. Without this, every interview a candidate ever does could surface
to any recruiter who knew their email.

### 2. Per-stage visibility
A candidate completing a pipeline against JD X may want their score
visible to recruiter X but not their transcript / code submission. We
need granular controls:
- Overall score (always visible to recruiter)
- Per-stage score (yes by default)
- Voice transcript / replay (opt-in)
- Submitted code (opt-in)
- AI code review (opt-in)
- Behaviour events / hint history (opt-in — most sensitive)

### 3. Revocation
The candidate must be able to withdraw their submission. Question: does
revocation un-share data the recruiter already saw, or only future
views? Industry standard is "future only, but visibility log is
preserved so we can prove what was shared when." Worth getting legal
review before shipping.

## Schema sketch (subject to revision)

```prisma
// Each candidate-recruiter sharing relationship is a row. Born when
// the candidate applies; mutable scope; revocable.
model RecruiterShare {
  id            String   @id @default(uuid())
  candidateId   String
  jobPostingId  String
  sequentialInterviewId String  @unique  // one share per pipeline application
  status        ShareStatus @default(ACTIVE)  // ACTIVE | REVOKED
  // Granular visibility flags. UI offers a "share everything" preset
  // but each can be toggled independently.
  shareTranscript     Boolean @default(false)
  shareReplay         Boolean @default(false)
  shareCode           Boolean @default(false)
  shareCodeReview     Boolean @default(false)
  shareBehaviorEvents Boolean @default(false)
  createdAt     DateTime @default(now())
  revokedAt     DateTime?
}

enum ShareStatus {
  ACTIVE
  REVOKED
}

// Audit log — what was viewed when. Read-only from the app. Required
// for the legal "we can prove what was visible when" claim.
model RecruiterView {
  id                String   @id @default(uuid())
  recruiterId       String
  recruiterShareId  String
  viewedAt          DateTime @default(now())
  // What the recruiter saw. Useful for "this candidate revoked
  // after we already viewed X" questions.
  surfacesViewed    String[]  // ["overall_score", "code", ...]
}
```

## API surface (rough)

```
Recruiter-facing:
  GET  /recruiter/jobs/:id/applicants       — leaderboard
  GET  /recruiter/applicants/:shareId       — single applicant detail
  GET  /recruiter/applicants/:shareId/replay — voice replay (gated by share)
  GET  /recruiter/applicants/:shareId/code   — submitted code (gated)

Candidate-facing:
  POST /jobs/:id/apply                       — creates RecruiterShare + redirects
                                               to sequential setup
  GET  /me/shares                            — list my active shares
  PATCH /me/shares/:id                       — toggle visibility flags
  POST /me/shares/:id/revoke                 — revoke share
```

## Implementation phases

The 2-week estimate from the suggestions list assumed we know what we're
building. With this RFC ratified the phasing would be:

**Week 1 — Foundations**
- Schema + migrations (RecruiterShare, RecruiterView, audit logging)
- Recruiter-side RBAC: ensure existing ClerkAuthGuard branches on
  User.role for recruiter routes
- Candidate-facing share-management UI (toggle visibility, revoke)

**Week 2 — Recruiter UI**
- JobPosting create/edit form (was scaffolded but never finished)
- Applicants leaderboard with filters
- Single-applicant detail page (re-uses existing scorecard pages with
  share-gated guards)
- Audit-log write on every view

**Out of scope for week-2 ship**
- Recruiter-to-candidate messaging (separate feature, separate consent)
- Payment / billing (depends on pricing decisions we don't have)
- Recruiter analytics across many candidates (Phase E)

## Open questions

1. **Email gating.** Today candidates auth via Clerk. Do recruiters
   also auth via Clerk, or do we want SSO from a separate IDP for
   companies? Probably Clerk + organisations for v1; SSO when a
   customer demands it.
2. **GDPR / KVKK regional posture.** The audit log + PII-redacted CV
   text shipped earlier go some way toward compliance but neither is
   "auditable to a regulator". If we sell into the EU we need a
   data-processor agreement template and a way for candidates to
   request export/deletion. Out of scope here; worth flagging now so
   we don't bake assumptions we'll regret.
3. **What's the recruiter's "leaderboard score"?** Combined pipeline
   score is the obvious answer. But: should it be weighted by stage
   relevance to the JD? Should we cap visible scores so recruiters
   don't fixate on the top-1%? Worth A/B-testing once we have signal.
4. **Anonymous vs identified candidates.** Some platforms let recruiters
   see only-pseudonymous scorecards until they want to "unlock" the
   candidate. Reduces bias. Possibly worth doing as the default —
   ask product/legal.

## Path forward

Before any code:
1. Owner: PM/Founder decides on opt-in vs opt-out default for share
   creation.
2. Owner: Eng lead picks Clerk-orgs vs separate IDP for recruiters.
3. Owner: Legal review on audit-log retention + revocation semantics.

Once those three are decided, the implementation is a focused 2-week
effort following the phasing above.
