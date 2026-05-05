-- Adds per-question coaching feedback to the deep-evaluation scorecard.
-- Nullable so historical rows produced before this column existed keep
-- working without a backfill — the frontend renders the section only when
-- the field is non-null and non-empty.

ALTER TABLE "InterviewEvaluation"
  ADD COLUMN "questionFeedback" JSONB;
