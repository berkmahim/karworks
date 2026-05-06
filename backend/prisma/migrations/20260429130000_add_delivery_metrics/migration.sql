-- Adds the deterministic delivery-score channel to InterviewEvaluation.
-- `deliveryScore` is the headline 0-100 number used by the third gauge on
-- the results page; `deliveryMetrics` is the raw breakdown (WPM, filler
-- counts, notes) so the UI can render details without re-deriving.
--
-- Both nullable so legacy rows produced before this column keep rendering
-- without a backfill — the frontend simply hides the gauge when the column
-- is null.

ALTER TABLE "InterviewEvaluation"
  ADD COLUMN "deliveryScore" INTEGER,
  ADD COLUMN "deliveryMetrics" JSONB;
