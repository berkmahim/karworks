# Live Interview Context Contract

## Purpose

Every voice room must start from one prepared, persisted interview contract.
The contract determines authority, CV/job fit verification, exact questions,
professional follow-up technique, and provider runtime rules before the browser
can connect to ElevenLabs.

## Context Authority

Job-linked rooms use recruiter-owned data. `JobsService.buildInterviewContext`
serializes the posting title, company, seniority, explicit skills, discipline,
specialization, scorecard, and full description into the room snapshot. Direct
job-stage creation also checks that the category exists in the posting and
rejects candidate custom instructions.

Self-created rooms use candidate-owned inputs. `customInstructions` is bounded
to 3,000 characters and can control focus or question style, but cannot change
the category, disable evaluation, request coaching, override safety rules, or
replace recruiter requirements. Self-serve sequential flows copy the same
instructions to each child room.

## Prepared Plan

`PlanGeneratorService.generatePlan` combines the parsed CV, latest CV analysis,
job requirements, category, seniority, track hints, time budget, and authorized
custom instructions. Each generated subarea contains:

- `primaryQuestion`: the exact tailored question the voice agent asks.
- `evidenceTarget`: internal evidence sought by the interviewer; never spoken.
- `followUpAngles`: bounded probes for ownership, depth, tradeoffs, results, and
  reflection.
- `focus` and `title`: plan navigation metadata.

The plan also contains `alignment`, with `STRONG_MATCH`, `PARTIAL_MATCH`,
`WEAK_MATCH`, or `UNKNOWN`, evidence-backed matches and gaps, and one required
neutral verification question. Missing CV evidence is treated as unproven, not
as proof that the candidate lacks a skill.

`isPreparedInterviewPlan` rejects legacy topic-only JSON and malformed model
output. Generated strings and arrays are bounded before persistence.

## Room Preparation

`POST /interviews/:id/room/prepare` is the mandatory voice-room gate.
`InterviewsService.prepareLiveRoom` verifies ownership and category, reuses a
complete prepared plan, or generates and persists the current contract. The
frontend `prepareInterviewRoom` client calls this endpoint in parallel with the
candidate profile and CV-analysis reads. The `InterviewRoom` component is not
mounted until all three results are ready, so an empty dynamic-variable payload
cannot start a session.

Standalone preview flows also block their Start button after plan-generation
failure. Sequential HR, Technical, and English voice stages are covered by the
same preparation gate even though they do not use the standalone preview.

## Dynamic Variables

`buildDynamicVariables` formats the persisted plan and sends these additional
contract values to ElevenLabs:

- `plan_integrity_rule`
- `professional_interview_method`
- `cv_job_alignment`
- `cv_job_verification_rule`
- `custom_interview_instructions`
- `custom_instruction_rule`
- `agent_data_security_rule`
- `interview_contract_version`

`formatPlanForPrompt` renders the exact primary question, evidence target, and
follow-up angles for each generated subarea while remaining compatible with
legacy static plans.

Every external or model-derived dynamic value is normalized, filtered, length
bounded, and wrapped in an `UNTRUSTED_AGENT_DATA` envelope by
`frontend/lib/prompt-safety.ts`. Trusted policy variables never interpolate an
external value; for example, the verification rule points to the fenced
alignment data instead of embedding its generated question into policy text.

## Candidate Job-Post Fit

`CandidateJobPostsService` now includes parsed CV text, not only the profile
tech-stack list, in its deterministic saved-post match calculation. Starting a
saved post still runs the richer model-generated alignment during live-room
preparation.

## Provider Boundary

The current ElevenLabs React SDK sends dynamic variables from the browser. The
application prevents accidental empty or stale context and persists the source
contract server-side. Cryptographic protection against a deliberately modified
browser would require backend-owned voice orchestration or a provider feature
that seals server-issued conversation-initiation context. Evaluation continues
to use persisted server data rather than trusting webhook dynamic variables.

The required dashboard prompt is maintained in
`docs/elevenlabs-interview-agent-prompt.md`.
