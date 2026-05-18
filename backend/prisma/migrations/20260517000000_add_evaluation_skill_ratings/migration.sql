-- Per-skill radar ratings for the Deep Evaluation scorecard.
--
-- InterviewEvaluation.skillRatings Json? — an array of
--   { skill: string, score: 0-100, summary: string }
-- objects, one per fixed competency for the interview's category. HR,
-- TECHNICAL and SYSTEM_DESIGN each have their own axis set (see
-- SKILL_RUBRIC_BY_CATEGORY in interviews.service.ts).
--
-- Powers the candidate-facing skill radar chart and, later, the
-- recruiter-side skill comparison. Nullable so evaluations produced
-- before this column existed keep working — the UI hides the radar
-- when skillRatings is null.

ALTER TABLE "InterviewEvaluation"
  ADD COLUMN "skillRatings" JSONB;
