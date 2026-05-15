-- Sequential interview flow feature.
--
-- Adds:
--   - SequentialInterviewStatus enum
--   - SequentialInterview model (parent row linking 3 stage Interview rows)
--   - Interview.sequentialInterviewId / sequentialStage (back-pointer)
--
-- Cascade rules:
--   - SequentialInterview → User: cascade on delete (a deleted user's
--     flows go with them; the underlying child Interview rows already
--     have their own onDelete: SetNull or restrict from earlier
--     migrations).
--   - Interview.sequentialInterviewId is a plain column without a formal
--     FK because the parent already references each stage explicitly
--     via the three *InterviewId columns. Storing the back-pointer as a
--     plain string keeps the relation simple and avoids three
--     "this Interview is part of HR / TECHNICAL / CODING" relation
--     names cluttering Interview.

CREATE TYPE "SequentialInterviewStatus" AS ENUM (
  'IN_PROGRESS',
  'COMPLETED',
  'ABANDONED'
);

ALTER TABLE "Interview"
  ADD COLUMN "sequentialInterviewId" TEXT,
  ADD COLUMN "sequentialStage" TEXT;

CREATE TABLE "SequentialInterview" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "status" "SequentialInterviewStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "hrInterviewId" TEXT NOT NULL,
    "technicalInterviewId" TEXT NOT NULL,
    "codingInterviewId" TEXT NOT NULL,
    "targetJobDescription" TEXT,
    "difficulty" "InterviewDifficulty" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "SequentialInterview_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SequentialInterview_hrInterviewId_key"
  ON "SequentialInterview"("hrInterviewId");
CREATE UNIQUE INDEX "SequentialInterview_technicalInterviewId_key"
  ON "SequentialInterview"("technicalInterviewId");
CREATE UNIQUE INDEX "SequentialInterview_codingInterviewId_key"
  ON "SequentialInterview"("codingInterviewId");
CREATE INDEX "SequentialInterview_candidateId_status_idx"
  ON "SequentialInterview"("candidateId", "status");

ALTER TABLE "SequentialInterview"
  ADD CONSTRAINT "SequentialInterview_candidateId_fkey"
  FOREIGN KEY ("candidateId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
