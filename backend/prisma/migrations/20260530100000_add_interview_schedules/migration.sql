-- Recruiter ops: candidate interview scheduling with calendar invites.
-- Additive only.

-- CreateEnum
CREATE TYPE "InterviewScheduleStatus" AS ENUM ('SCHEDULED', 'RESCHEDULED', 'CANCELLED', 'COMPLETED');

-- CreateTable
CREATE TABLE "InterviewSchedule" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "sequentialInterviewId" TEXT,
  "jobId" TEXT,
  "candidateEmail" TEXT NOT NULL,
  "scheduledStart" TIMESTAMP(3) NOT NULL,
  "scheduledEnd" TIMESTAMP(3) NOT NULL,
  "durationMinutes" INTEGER NOT NULL,
  "timezone" TEXT NOT NULL,
  "status" "InterviewScheduleStatus" NOT NULL DEFAULT 'SCHEDULED',
  "sequence" INTEGER NOT NULL DEFAULT 0,
  "location" TEXT,
  "meetingUrl" TEXT,
  "createdByUserId" TEXT NOT NULL,
  "updatedByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "InterviewSchedule_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "InterviewSchedule" ADD CONSTRAINT "InterviewSchedule_sequentialInterviewId_fkey" FOREIGN KEY ("sequentialInterviewId") REFERENCES "SequentialInterview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewSchedule" ADD CONSTRAINT "InterviewSchedule_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "InterviewSchedule_clerkOrgId_scheduledStart_idx" ON "InterviewSchedule"("clerkOrgId", "scheduledStart");

-- CreateIndex
CREATE INDEX "InterviewSchedule_clerkOrgId_sequentialInterviewId_idx" ON "InterviewSchedule"("clerkOrgId", "sequentialInterviewId");

-- CreateIndex
CREATE INDEX "InterviewSchedule_clerkOrgId_jobId_idx" ON "InterviewSchedule"("clerkOrgId", "jobId");
