-- Camera-based visual affect telemetry for live interviews.
-- Additive only. Stores compact derived signals, never raw video/images.

-- CreateEnum
CREATE TYPE "VisualSignalPhase" AS ENUM ('AI_SPEAKING', 'CANDIDATE_ANSWERING', 'IDLE', 'UNKNOWN');

-- AlterTable
ALTER TABLE "InterviewEvaluation" ADD COLUMN "visualConfidenceScore" INTEGER;
ALTER TABLE "InterviewEvaluation" ADD COLUMN "visualAnalysis" JSONB;

-- CreateTable
CREATE TABLE "InterviewVisualSignal" (
  "id" TEXT NOT NULL,
  "interviewId" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "phase" "VisualSignalPhase" NOT NULL,
  "startedAtMs" INTEGER NOT NULL,
  "endedAtMs" INTEGER NOT NULL,
  "source" TEXT NOT NULL,
  "facePresentRatio" DOUBLE PRECISION NOT NULL,
  "attentionScore" INTEGER NOT NULL,
  "confidenceScore" INTEGER NOT NULL,
  "nervousnessScore" INTEGER NOT NULL,
  "uncertaintyScore" INTEGER NOT NULL,
  "lightingQuality" INTEGER NOT NULL,
  "motionScore" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "InterviewVisualSignal_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "InterviewVisualSignal" ADD CONSTRAINT "InterviewVisualSignal_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewVisualSignal" ADD CONSTRAINT "InterviewVisualSignal_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "InterviewVisualSignal_interviewId_startedAtMs_idx" ON "InterviewVisualSignal"("interviewId", "startedAtMs");

-- CreateIndex
CREATE INDEX "InterviewVisualSignal_candidateId_createdAt_idx" ON "InterviewVisualSignal"("candidateId", "createdAt");
