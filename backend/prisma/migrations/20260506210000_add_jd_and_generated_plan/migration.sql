-- JD as a first-class input + server-generated per-session outline.
--
-- `targetJobDescription` is the verbatim JD the candidate pasted on the
-- picker. The agent prompt only ever reads the first 1500 chars (sliced in
-- buildDynamicVariables) — we store the full thing here in case future
-- evaluator/replay features want it.
--
-- `generatedPlan` is the JSON shape produced by the dynamic plan generator
-- (`{ subareas, maxFollowupsPerSubarea, rationale }`). Persisting it
-- guarantees the agent reads the exact plan the candidate previewed —
-- without persistence, every Gemini call could produce a slightly
-- different plan, breaking the preview ↔ live-session contract.
--
-- Both nullable so legacy rows (no JD pasted, no dynamic plan generated)
-- continue to work; the dynamic-variables builder falls back to the
-- static outlines in interview-plan.ts when these are null.

ALTER TABLE "Interview"
  ADD COLUMN "targetJobDescription" TEXT,
  ADD COLUMN "generatedPlan" JSONB;
