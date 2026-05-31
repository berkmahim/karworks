# Recruiter Sidebar Navigation

## Purpose

Recruiter pages use the same persistent app shell as the candidate workspace: a fixed left sidebar, a compact breadcrumb header, and a constrained content canvas. This keeps the product navigation consistent across candidate and recruiter modes while letting each audience keep its own menu structure.

## Structure

`AppShell` accepts a `variant` prop:

- `candidate` renders the candidate menu, notification header, credit chip, and candidate footer links.
- `recruiter` renders recruiter operations links, recruiter breadcrumbs, an organization switcher in the header, and recruiter footer links.

`AppSidebar` owns the audience-specific navigation arrays. Recruiter navigation includes dashboard, jobs, candidates, templates, team, audit, and settings. The root recruiter dashboard is active only on `/recruiter`; nested recruiter routes activate their own sidebar item.

## Design Notes

The recruiter panel intentionally no longer uses `TopNav`. `TopNav` remains available for signed-out marketing/auth surfaces and any non-sidebar public shell. Recruiter organization switching stays visible in the top breadcrumb header so the sidebar can remain focused on navigation and account/theme controls.
