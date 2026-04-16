-- AlterTable
ALTER TABLE "User" ADD COLUMN     "cvText" TEXT;

-- CreateTable
CREATE TABLE "InterviewEvaluation" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "cvScore" INTEGER NOT NULL,
    "interviewScore" INTEGER NOT NULL,
    "overallScore" INTEGER NOT NULL,
    "pros" TEXT[],
    "cons" TEXT[],
    "cvDiscrepancies" TEXT[],
    "hiddenStrengths" TEXT[],
    "detailedFeedback" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InterviewEvaluation_interviewId_key" ON "InterviewEvaluation"("interviewId");

-- AddForeignKey
ALTER TABLE "InterviewEvaluation" ADD CONSTRAINT "InterviewEvaluation_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;
