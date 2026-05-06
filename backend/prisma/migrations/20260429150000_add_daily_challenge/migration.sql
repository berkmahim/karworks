-- Daily Challenge — track which Interview rows were taken as the day's
-- challenge so the dashboard widget can show "Already done today" state.
--
-- DATE (not TIMESTAMP) because the challenge is calendar-day-bucketed in
-- UTC; storing the time component would create off-by-one bugs across
-- timezones.
--
-- Composite index lets us answer "has candidate X taken today's challenge?"
-- without a sequential scan of every interview they've ever done.

ALTER TABLE "Interview"
  ADD COLUMN "dailyChallengeDate" DATE;

CREATE INDEX "Interview_candidate_daily_idx"
  ON "Interview" ("candidateId", "dailyChallengeDate");
