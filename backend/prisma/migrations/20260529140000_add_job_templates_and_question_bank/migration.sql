-- Recruiter ops: reusable job templates + an org-scoped question bank.
-- Additive only. Reuses the existing InterviewCategory / InterviewDifficulty /
-- Discipline / Specialization enums.

-- CreateTable
CREATE TABLE "JobTemplate" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "createdByUserId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "title" TEXT,
  "description" TEXT,
  "seniority" "InterviewDifficulty",
  "stages" "InterviewCategory"[],
  "discipline" "Discipline",
  "specialization" "Specialization",
  "codingLanguage" TEXT,
  "language" TEXT,
  "scorecardTemplate" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "JobTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JobTemplate_clerkOrgId_updatedAt_idx" ON "JobTemplate"("clerkOrgId", "updatedAt");

-- CreateTable
CREATE TABLE "QuestionBankItem" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "createdByUserId" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "category" "InterviewCategory" NOT NULL,
  "difficulty" "InterviewDifficulty",
  "tags" TEXT[],
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "QuestionBankItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QuestionBankItem_clerkOrgId_category_idx" ON "QuestionBankItem"("clerkOrgId", "category");
