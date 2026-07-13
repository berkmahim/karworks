# Dashboard + sidebar redesign — premium SaaS

> Rewrote the real candidate `/dashboard` and redesigned the app sidebar using the premium SaaS design language established on the landing page.

## Sidebar (`components/layout/app-sidebar.tsx`)

### Changes
- **Rounded corners**: all nav links, the logo mark, collapse button, and quick-action link now use `rounded-lg` instead of `rounded-sm`.
- **Grouped navigation**: nav items are organized into labeled groups with mono section headers:
  - Candidate: Main / Practice / Account
  - Recruiter: Main / Manage / Account
- **Active state**: left accent bar (`absolute left-0 h-5 w-1 rounded-r-full bg-primary`) + `bg-primary/10` background instead of the old bordered box.
- **Logo mark**: gradient-filled rounded square (`bg-gradient-to-br from-foreground to-foreground/60`) inside a bordered rounded container.
- **Quick-action footer link**: a prominent "Start interview" (candidate) / "View analytics" (recruiter) link with icon, chevron, and hover accent — appears above the user controls when expanded.
- **Width**: nudged from 240px to 248px for slightly more breathing room.
- **Collapsed mode**: group labels hidden, dividers between groups instead, icons centered.
- **Backward compat**: flat `NAV_ITEMS` and `RECRUITER_NAV_ITEMS` arrays still exported for any callers that import them directly.

### Preserved
- All nav item `href`, `matchPrefix`, `tourId`, and `labelKey` values unchanged.
- `useSidebar` collapse/toggle behavior unchanged.
- `UserButton`, `ThemeToggle`, and `data-tour` attributes preserved.

## Dashboard (`app/(app)/dashboard/page.tsx` + `components/dashboard/dashboard-content.tsx`)

### Architecture
The page remains a **server component** that handles auth (`auth()`, `currentUser()`), data fetching (`fetchUserProfile`, `fetchInterviews`, `fetchGlobalReport`, `fetchBenchmarks`), and derived metric computation. It delegates all presentation to a new **client component** `DashboardContent` that handles framer-motion animations and recharts.

### Dashboard sections

1. **Profile banner** (conditional) — rounded warning-style banner when profile is incomplete, with a "Complete Profile" button.

2. **Welcome header** — gradient-text name (`kw-gradient-text`), date, description, gradient orb glow in the corner, dual CTA buttons ("Start interview" + "View growth"), and a status sidebar with profile readiness / latest session / latest score.

3. **Resume banner** (conditional) — rounded card with accent border for the next unfinished interview, with a "Resume" button.

4. **KPI row** (4 cards) — Completed / Average score / Benchmark / CV strength. Each card has:
   - Icon in accent-tint rounded square
   - Count-up animation on scroll-into-view (`useInView` + `requestAnimationFrame` with cubic easing)
   - Value + sub-text
   - Hover lift + shadow

5. **Performance trend** — recharts `AreaChart` with:
   - Gradient fill (`linearGradient` from accent to transparent)
   - Accent stroke (`oklch(0.62 0.19 264)`)
   - Custom dots and active dots
   - Trend badge showing point delta
   - Empty state when < 2 evaluated sessions

6. **Quick actions** — `DailyChallengeCard` (reused unchanged) + `ActionTile` links:
   - Job Post Interview Builder (accent)
   - Run a full pipeline (accent)
   - Update profile
   - View CV analysis (if resume exists)
   - Career analysis (if global report exists)

7. **Recent interviews** — list of 6 most recent interviews with:
   - Status icons (checkmark / play / alert) in accent-tint or muted squares
   - Topic label (specialization → discipline → category)
   - Date + category
   - Score with `/100` suffix, or Resume + Delete buttons for unfinished, or status badge
   - Hover highlight
   - "View all" link to `/interviews`

8. **Profile readiness** — gradient progress bar + 3-step checklist (target role / tech stack / CV uploaded) with success/muted states.

### Data preserved
All the same API calls and derived metrics from the original dashboard:
- `completedCount`, `averageScore`, `benchmark`, `cvStrength`
- `profileCompletion` (33% per step + 1% when all three)
- `nextUnfinished`, `latestScore`, `latestInterview`
- `showProfileBanner`, `technicalIdentity`
- `INTERVIEW_CATEGORY_LABELS`, `DISCIPLINE_LABELS`, `SPECIALIZATION_LABELS` for labels

### Reused components
- `DailyChallengeCard` — unchanged
- `DeleteInterviewButton` — unchanged
- `Card`, `CardContent`, `CardHeader`, `CardTitle` — existing UI primitives
- `Badge`, `Button` — existing UI primitives

### No longer imported by dashboard
- `ProgressChart` — the dashboard now has its own inline area chart; `ProgressChart` is still used by other pages if any.
- `InterviewHistoryTable` — the dashboard shows a compact recent list instead; the full table is available at `/interviews`.
- `StartInterviewButton` — replaced by inline CTA buttons in the welcome header + action tiles.
- `ProfileBanner` — replaced by an inline animated banner in `DashboardContent`.

## Verification
- `npm run build` — clean (0 errors, `/dashboard` + `/dashboard-sample` routes registered)
- `npm run lint` — 0 errors (26 pre-existing warnings, none new)
- `npm test` — 152 passed
- `node scripts/find-stray-space-nodes.js` — 0 findings
- `curl localhost:3001/dashboard` — 307 redirect (auth-gated, expected)

## Files
- `frontend/components/layout/app-sidebar.tsx` — full rewrite
- `frontend/app/(app)/dashboard/page.tsx` — rewritten (server component, delegates to client)
- `frontend/components/dashboard/dashboard-content.tsx` — new client component
- `frontend/TODO.md` — Done entry
- `docs/dashboard-sidebar-redesign.md` — this file