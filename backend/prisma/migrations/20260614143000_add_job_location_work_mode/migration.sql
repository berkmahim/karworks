-- Candidate-facing job search metadata.
-- Additive only: existing postings remain valid with null location/workMode
-- and an empty skills array.

-- CreateEnum
CREATE TYPE "JobWorkMode" AS ENUM ('REMOTE', 'HYBRID', 'ON_SITE');

-- AlterTable
ALTER TABLE "JobPosting"
  ADD COLUMN "location" TEXT,
  ADD COLUMN "workMode" "JobWorkMode",
  ADD COLUMN "skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE INDEX "JobPosting_workMode_idx" ON "JobPosting"("workMode");
