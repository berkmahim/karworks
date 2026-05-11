-- Live coding feature — Phase A foundation.
--
-- Three new tables:
--   - CodingProblem: curated bank of problems (hand-validated, NOT
--     LLM-generated — buggy test cases would block candidates).
--   - CodingProblemTestCase: per-problem (input → expected output) pairs,
--     split between visible examples and hidden cases.
--   - CodingSubmission: every "Run" or "Submit" the candidate makes
--     during a live-coding session, with full per-test breakdown.
--
-- Plus one column on Interview:
--   - selectedProblemIds: which problems from the bank the plan generator
--     picked for this session. Empty array on non-coding interviews.
--
-- Cascade rules:
--   - CodingProblemTestCase → CodingProblem: cascade (test cases are
--     meaningless without their parent problem).
--   - CodingSubmission → Interview: cascade (audit trail dies with the
--     interview row, same as existing scorecard).
--   - CodingSubmission → CodingProblem: NO cascade — we want to preserve
--     submission history even if a problem is later removed from the bank.

ALTER TABLE "Interview"
  ADD COLUMN "selectedProblemIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "CodingProblem" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "difficulty" "InterviewDifficulty" NOT NULL,
    "topics" TEXT[],
    "description" TEXT NOT NULL,
    "examples" JSONB NOT NULL,
    "constraints" TEXT[],
    "starterCode" JSONB NOT NULL,
    "referenceSolution" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodingProblem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CodingProblem_slug_key" ON "CodingProblem"("slug");
CREATE INDEX "CodingProblem_difficulty_idx" ON "CodingProblem"("difficulty");

CREATE TABLE "CodingProblemTestCase" (
    "id" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "expected" JSONB NOT NULL,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "weight" INTEGER NOT NULL DEFAULT 1,
    "ordinal" INTEGER NOT NULL,

    CONSTRAINT "CodingProblemTestCase_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CodingProblemTestCase_problemId_ordinal_idx"
  ON "CodingProblemTestCase"("problemId", "ordinal");

ALTER TABLE "CodingProblemTestCase"
  ADD CONSTRAINT "CodingProblemTestCase_problemId_fkey"
  FOREIGN KEY ("problemId") REFERENCES "CodingProblem"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CodingSubmission" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "passedCount" INTEGER NOT NULL,
    "totalCount" INTEGER NOT NULL,
    "totalRuntimeMs" INTEGER,
    "totalMemoryKb" INTEGER,
    "perTestResults" JSONB NOT NULL,
    "isFinal" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodingSubmission_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CodingSubmission_interviewId_createdAt_idx"
  ON "CodingSubmission"("interviewId", "createdAt");

ALTER TABLE "CodingSubmission"
  ADD CONSTRAINT "CodingSubmission_interviewId_fkey"
  FOREIGN KEY ("interviewId") REFERENCES "Interview"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CodingSubmission"
  ADD CONSTRAINT "CodingSubmission_problemId_fkey"
  FOREIGN KEY ("problemId") REFERENCES "CodingProblem"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
