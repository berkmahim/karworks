-- AI code review + hint feature.
--
-- Two changes:
--
-- 1. CodingSubmission.codeReview Json? — caches the per-submission
--    Gemini code-review output so re-visits don't burn API calls.
--    Generated on-demand by the coding-results page, not at submit
--    time (candidate might never visit results).
--
-- 2. CodingHint table — one row per hint request during a session.
--    Stored separately from CodingSubmission because hints happen
--    between submissions; we want the full ordered history for the
--    recruiter dashboard, not just an aggregate count.
--
-- Cascade:
--   - CodingHint → Interview: cascade (hint history dies with the
--     interview row, like submissions).
--   - CodingHint → CodingProblem: RESTRICT (preserve hint history
--     even if a problem is later retired from the bank, same policy
--     we used for submissions).

ALTER TABLE "CodingSubmission"
  ADD COLUMN "codeReview" JSONB;

CREATE TABLE "CodingHint" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,
    "hintNumber" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "codeSnapshot" TEXT,
    "language" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodingHint_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CodingHint_interviewId_problemId_hintNumber_idx"
  ON "CodingHint"("interviewId", "problemId", "hintNumber");

ALTER TABLE "CodingHint"
  ADD CONSTRAINT "CodingHint_interviewId_fkey"
  FOREIGN KEY ("interviewId") REFERENCES "Interview"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CodingHint"
  ADD CONSTRAINT "CodingHint_problemId_fkey"
  FOREIGN KEY ("problemId") REFERENCES "CodingProblem"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
