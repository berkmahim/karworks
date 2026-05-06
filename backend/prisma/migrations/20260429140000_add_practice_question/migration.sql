-- Adds the per-question retry channel.
--
-- `practiceQuestion` carries the verbatim question text the agent should
-- lead with for this session — set when the candidate clicks "Try this
-- again" on a specific QuestionFeedback row. Nullable for normal sessions
-- that aren't retries.
--
-- `practiceQuestionSourceInterviewId` records the originating interview so
-- the retry's results page can show provenance ("Originally asked in
-- interview X"). Plain string FK kept loose — we don't want a hard FK
-- because deleting the original interview shouldn't cascade-delete a retry.

ALTER TABLE "Interview"
  ADD COLUMN "practiceQuestion" TEXT,
  ADD COLUMN "practiceQuestionSourceInterviewId" TEXT;
