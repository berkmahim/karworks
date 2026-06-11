# Swiss interface redesign

## Purpose

The Karworks live-interview and recruiter evidence surfaces now use a
premium editorial-minimal UI pattern: large typography, strict grid structure,
hairline borders, and evidence-first tables instead of generic SaaS cards,
glows, gradient backgrounds, and decorative status widgets.

## Reusable component structure

- `frontend/components/ui/evidence-layout.tsx`
  - `EvidenceKpiStrip`: horizontal KPI strip for structural counts such as
    review-ready, in-progress, and average score.
  - `SupportModeBanner`: persistent read-only support/human-in-the-loop banner.
  - `HairlinePanel`: section shell with border-y/border-b structure and no
    floating shadow.
  - `RubricMatrix`: audit-style score/evidence table for candidate scorecards
    and admin support records.

## System-wide primitive rules

The design language is now enforced at the shared primitive layer so new pages
inherit the same feel without bespoke styling:

- `Button`, `Input`, `Textarea`, `Select`, `DropdownMenu`, `Dialog`,
  `Tooltip`, `Badge`, `Card`, `Table`, and `DataPanel` use small radii,
  hairline borders, neutral surfaces, no heavy shadows, and consistent focus
  rings.
- Authenticated shells (`AppShell`, `AppSidebar`, `TopHeader`, `AppFooter`, and
  `AdminShell`) use solid backgrounds, structural borders, square controls, and
  no ambient blobs or glass blur.
- Legacy sparkle/lightning/rocket decorative icons were replaced with neutral
  evidence, route, activity, or checklist icons.
- Shared social image output uses flat solid tints instead of gradient chips.
- The live-interview avatar keeps live-state rings only where a session is
  active; decorative radial glow/drop-shadow treatment was removed.

## Applied screens

- `frontend/components/interview/interview-room.tsx`
  - Replaced avatar/card composition with a two-column interview desk.
  - Left side focuses on the current prompt, target role, job brief, and a raw
    waveform line.
  - Right side handles device state, camera preview when visual affect is
    enabled, inline permission/error states, and large touch-safe controls.

- `frontend/app/recruiter/jobs/[id]/page.tsx`
  - Replaced summary cards with `EvidenceKpiStrip`.
  - Added explicit decision-support banner.
  - Added job-scoped `RubricMatrix` so candidate evidence is scannable before
    opening individual scorecards.

- `frontend/app/recruiter/candidates/[id]/page.tsx`
  - Reworked the detailed scorecard into per-stage rubric matrices.
  - Scores, skill ratings, strengths, risks, integrity signals, and feedback are
    shown as explainable evidence rows with human review context.

- `frontend/app/admin/users/page.tsx`
  - Replaced card table wrapper with KPI strip, support banner, and a dense
    hairline user table.

- `frontend/app/admin/users/[id]/page.tsx`
  - Converted profile signals and credit ledger into rubric/table structures
    suitable for support review.

- `frontend/components/recruiter/candidates-view.tsx`,
  `frontend/components/recruiter/candidate-leaderboard.tsx`, and
  `frontend/components/recruiter/talent-comparison.tsx`
  - Tightened recruiter pipeline primitives so the broader candidate workflow
    follows the same audit-table language.

- All app routes and shared component surfaces
  - Removed remaining oversized rounded panels, heavy shadows, blur/glass
    treatments, gradient-backed cards, purple/violet brand accents, and
    decorative hype icons from the active UI layer.
  - The banned-pattern scan now covers `frontend/app` and
    `frontend/components` for the project-specific slop filters.

## Tailwind implementation pattern

Use these primitives for new high-trust views:

- Layout: `border-y border-border`, `border-b border-border`,
  `grid lg:grid-cols-[...]`, `bg-background`, `bg-muted/10`.
- Type: large `tracking-tight` headings, `font-mono text-[11px] uppercase` only
  for formal table headers and structural labels.
- Data: native tables or `RubricMatrix`; score values use `tabular-nums`.
- Controls: minimum 44px touch targets, inline alerts, no decorative pulsing
  status dots.
- Avoid: gradients, glow effects, heavy shadows, card stacks as the default
  layout, rounded-2xl surfaces, fake metrics, and decorative live indicators.

## Human-in-the-loop rule

Every recruiter score or status screen should explicitly show that Karworks is
decision support. If a metric is unavailable, the UI must say so plainly rather
than infer or fabricate a number. The current disparate-impact rows therefore
show `N/A` because protected-class data is not collected in these views.
