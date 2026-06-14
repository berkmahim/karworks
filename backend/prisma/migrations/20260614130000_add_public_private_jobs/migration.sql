-- Public/private recruiter postings + candidate invitation allowlist.
-- Additive only. Existing postings default to PUBLIC to preserve current
-- magic-link behavior during pre-launch.

-- CreateEnum
CREATE TYPE "JobVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- CreateEnum
CREATE TYPE "JobInvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED');

-- AlterTable
ALTER TABLE "JobPosting"
  ADD COLUMN "companyName" TEXT,
  ADD COLUMN "visibility" "JobVisibility" NOT NULL DEFAULT 'PUBLIC';

-- CreateTable
CREATE TABLE "JobInvitation" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "invitedByUserId" TEXT NOT NULL,
  "candidateId" TEXT,
  "sequentialInterviewId" TEXT,
  "status" "JobInvitationStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "JobInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JobPosting_visibility_status_idx" ON "JobPosting"("visibility", "status");

-- CreateIndex
CREATE UNIQUE INDEX "JobInvitation_jobId_email_key" ON "JobInvitation"("jobId", "email");

-- CreateIndex
CREATE INDEX "JobInvitation_email_status_idx" ON "JobInvitation"("email", "status");

-- CreateIndex
CREATE INDEX "JobInvitation_clerkOrgId_jobId_idx" ON "JobInvitation"("clerkOrgId", "jobId");

-- AddForeignKey
ALTER TABLE "JobInvitation"
  ADD CONSTRAINT "JobInvitation_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
