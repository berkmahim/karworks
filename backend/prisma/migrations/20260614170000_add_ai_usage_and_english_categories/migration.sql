-- Add new assessment categories and reusable content banks.

ALTER TYPE "InterviewCategory" ADD VALUE IF NOT EXISTS 'AI_USAGE';
ALTER TYPE "InterviewCategory" ADD VALUE IF NOT EXISTS 'ENGLISH_PROFICIENCY';

CREATE TYPE "InterviewContentSource" AS ENUM ('CURATED', 'AUTHORED');
CREATE TYPE "AiUsageScenarioKind" AS ENUM ('PROMPT_AUTHORING', 'BUG_GUIDANCE');

ALTER TABLE "Interview"
  ADD COLUMN "aiUsageSubmission" JSONB,
  ADD COLUMN "englishMcqAttempt" JSONB;

ALTER TABLE "InterviewEvaluation"
  ADD COLUMN "proficiencyLevel" TEXT;

ALTER TABLE "SequentialInterview"
  ADD COLUMN "aiUsageInterviewId" TEXT,
  ADD COLUMN "englishInterviewId" TEXT;

CREATE UNIQUE INDEX "SequentialInterview_aiUsageInterviewId_key"
  ON "SequentialInterview"("aiUsageInterviewId");

CREATE UNIQUE INDEX "SequentialInterview_englishInterviewId_key"
  ON "SequentialInterview"("englishInterviewId");

CREATE TABLE "AiUsageScenario" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "brief" TEXT NOT NULL,
  "kind" "AiUsageScenarioKind" NOT NULL,
  "difficulty" "InterviewDifficulty" NOT NULL,
  "tasks" JSONB NOT NULL,
  "clerkOrgId" TEXT,
  "source" "InterviewContentSource" NOT NULL DEFAULT 'CURATED',
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "AiUsageScenario_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiUsageScenario_clerkOrgId_difficulty_idx"
  ON "AiUsageScenario"("clerkOrgId", "difficulty");

CREATE INDEX "AiUsageScenario_source_difficulty_idx"
  ON "AiUsageScenario"("source", "difficulty");

CREATE TABLE "EnglishMcqQuestion" (
  "id" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "options" TEXT[] NOT NULL,
  "correctIndex" INTEGER NOT NULL,
  "skill" TEXT,
  "difficulty" "InterviewDifficulty",
  "clerkOrgId" TEXT,
  "source" "InterviewContentSource" NOT NULL DEFAULT 'CURATED',
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "EnglishMcqQuestion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EnglishMcqQuestion_clerkOrgId_difficulty_idx"
  ON "EnglishMcqQuestion"("clerkOrgId", "difficulty");

CREATE INDEX "EnglishMcqQuestion_source_difficulty_idx"
  ON "EnglishMcqQuestion"("source", "difficulty");
