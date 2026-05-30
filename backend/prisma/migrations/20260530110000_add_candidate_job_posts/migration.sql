-- Candidate-side external job-post interview builder.
-- Additive only.

-- AlterTable
ALTER TABLE "SequentialInterview" ADD COLUMN "customJobPostId" TEXT;

-- CreateTable
CREATE TABLE "CandidateJobPost" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sourceText" TEXT NOT NULL,
  "jobTitle" TEXT,
  "companyName" TEXT,
  "seniority" "InterviewDifficulty" NOT NULL,
  "requiredSkills" TEXT[],
  "niceToHaveSkills" TEXT[],
  "responsibilities" TEXT[],
  "technologies" TEXT[],
  "languageRequirements" TEXT[],
  "softSkills" TEXT[],
  "matchScore" INTEGER NOT NULL,
  "skillGaps" TEXT[],
  "preparationRoadmap" TEXT[],
  "lastSequentialInterviewId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "CandidateJobPost_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "CandidateJobPost" ADD CONSTRAINT "CandidateJobPost_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequentialInterview" ADD CONSTRAINT "SequentialInterview_customJobPostId_fkey" FOREIGN KEY ("customJobPostId") REFERENCES "CandidateJobPost"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "CandidateJobPost_candidateId_updatedAt_idx" ON "CandidateJobPost"("candidateId", "updatedAt");

-- CreateIndex
CREATE INDEX "SequentialInterview_customJobPostId_idx" ON "SequentialInterview"("customJobPostId");
