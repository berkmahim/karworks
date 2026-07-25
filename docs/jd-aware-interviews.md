# JD-Aware Interviews

## Purpose

Interview questions must follow the job description when a candidate or recruiter provides one. The JD defines what to test; the candidate profile and CV calibrate depth, examples, and follow-up angles.

## Runtime Path

`frontend/lib/api.ts` builds ElevenLabs dynamic variables immediately before the live room starts. It now resolves the interview plan in this order:

1. Persisted `generatedPlan` from the backend, when available.
2. Deterministic JD-derived fallback plan from `getJobDescriptionFallbackPlan(...)`.
3. Static specialization/discipline fallback from `getInterviewPlan(...)`.

This matters for recruiter magic-link interviews because those stage rows can be created from a posting without a Gemini-generated plan. The fallback prevents a simple JD such as "React frontend developer" from producing generic backend or software-engineering questions.

Voice-room entry now calls `POST /interviews/:id/room/prepare`, so current rooms
must have a complete model-generated question and alignment contract before
ElevenLabs can connect. The deterministic fallback remains for legacy display
and non-room compatibility, not as the normal live-room path.

## Prompt Contract

When `has_job_description` is true, the agent receives:

- `job_description_excerpt`
- `jd_alignment_rule`
- `cv_job_alignment`
- `cv_job_verification_rule`
- a JD-aware `interview_plan`

The ElevenLabs system prompt should include `{{jd_alignment_rule}}` near the hard rules and should treat `{{interview_plan}}` as the source of truth for the live flow.
