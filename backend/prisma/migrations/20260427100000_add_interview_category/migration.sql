-- Add the new top-level interview category enum and column.
--
-- Every existing Interview row was created under the old technical-only flow,
-- so we backfill via the column default ('TECHNICAL') — no UPDATE needed.
-- The default stays in place after migration as a safety net for the rare code
-- path that might insert a row without going through the picker; the API
-- layer always sends an explicit value.
--
-- Discipline/Specialization columns remain nullable: the live-coding and HR
-- flows don't use them.

CREATE TYPE "InterviewCategory" AS ENUM ('TECHNICAL', 'LIVE_CODING', 'HR');

ALTER TABLE "Interview"
  ADD COLUMN "category" "InterviewCategory" NOT NULL DEFAULT 'TECHNICAL';
