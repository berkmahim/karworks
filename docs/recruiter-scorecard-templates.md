# Recruiter Scorecard Templates

## Purpose

Scorecard templates make recruiter job postings enterprise-ready by turning a
free-form interview into a standardized evaluation contract. Each posting can
store the rubric that hiring teams should use when reviewing candidates for
that role.

## Data Shape

`JobPosting.scorecardTemplate` is nullable JSON. It is validated at the API
boundary by `ScorecardTemplateDto` and `ScorecardCriterionDto` before being
stored:

- `name`: human-readable rubric name.
- `passThreshold`: optional total score required to pass.
- `minimumCriterionScore`: optional per-signal floor for manual review.
- `criteria`: one or more weighted hiring signals.
- criterion `knockout`: marks a signal that should trigger manual review when
  weak, even if the aggregate score is acceptable.

The field is returned only through recruiter-owned job endpoints. Public
candidate job reads intentionally omit it.

## UI Behavior

The recruiter job form now includes a scorecard section with defaults for role
fundamentals, problem solving, and communication. Recruiters can rename the
rubric, set thresholds, add/remove signals, adjust weights, and mark knockout
signals. The frontend sends the structured template with create/update job
requests.

## Future Use

The template is currently persisted and displayed as posting configuration.
Next enterprise steps can consume the same field to:

- weight candidate scorecards by role-specific criteria,
- highlight knockout risks in detailed reports,
- filter candidates below threshold,
- export a branded evidence report with the rubric attached,
- compare hiring consistency across jobs and teams.
