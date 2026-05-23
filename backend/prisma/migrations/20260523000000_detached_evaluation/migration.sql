-- Detached evaluation pipeline: background queue state for voice-interview
-- scoring. See docs/recruiter-panel.md / interviews evaluation notes.

-- Lifecycle enum for the queued evaluation worker.
CREATE TYPE "EvaluationStatus" AS ENUM (
  'NOT_STARTED',
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'FAILED'
);

-- New columns on Interview. NOT NULL columns get a default so existing rows
-- migrate cleanly; attempts starts at 0.
ALTER TABLE "Interview"
  ADD COLUMN "evaluationStatus" "EvaluationStatus" NOT NULL DEFAULT 'NOT_STARTED',
  ADD COLUMN "evaluationError" TEXT,
  ADD COLUMN "evaluationAttempts" INTEGER NOT NULL DEFAULT 0;

-- Backfill: any interview that already has a persisted evaluation is COMPLETED.
UPDATE "Interview" AS i
  SET "evaluationStatus" = 'COMPLETED'
  FROM "InterviewEvaluation" AS e
  WHERE e."interviewId" = i."id";
