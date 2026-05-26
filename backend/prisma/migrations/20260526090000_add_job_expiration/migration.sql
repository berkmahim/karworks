-- Add lazy job expiration. Null keeps existing postings open indefinitely.
ALTER TABLE "JobPosting" ADD COLUMN "expiresAt" TIMESTAMP(3);
ALTER TABLE "JobPosting" ADD COLUMN "scorecardTemplate" JSONB;

CREATE INDEX "JobPosting_clerkOrgId_status_expiresAt_idx"
  ON "JobPosting"("clerkOrgId", "status", "expiresAt");

CREATE TYPE "CodingProblemSource" AS ENUM ('CURATED', 'GENERATED');
CREATE TYPE "CandidatePipelineStatus" AS ENUM ('NEW', 'SHORTLISTED', 'ADVANCED', 'REJECTED', 'HIRED');
CREATE TYPE "RecruiterCommunicationType" AS ENUM ('INVITE', 'REMINDER', 'ADVANCE', 'REJECT', 'CUSTOM');
CREATE TYPE "TranscriptVisibility" AS ENUM ('ADMINS_ONLY', 'RECRUITERS', 'HIRING_TEAM');
CREATE TYPE "CandidateCollaborationType" AS ENUM ('COMMENT', 'TASK');
CREATE TYPE "AtsProvider" AS ENUM ('GREENHOUSE', 'LEVER', 'ASHBY', 'WORKABLE');
CREATE TYPE "IntegrationStatus" AS ENUM ('DISCONNECTED', 'CONNECTED', 'ERROR');

ALTER TABLE "CodingProblem"
  ADD COLUMN "typeSignatures" JSONB,
  ADD COLUMN "source" "CodingProblemSource" NOT NULL DEFAULT 'CURATED',
  ADD COLUMN "generatedForJobId" TEXT,
  ADD COLUMN "reviewStatus" TEXT DEFAULT 'AUTO_VALIDATED',
  ADD COLUMN "validationMeta" JSONB;

CREATE INDEX "CodingProblem_source_generatedForJobId_idx"
  ON "CodingProblem"("source", "generatedForJobId");

ALTER TABLE "CodingProblem"
  ADD CONSTRAINT "CodingProblem_generatedForJobId_fkey"
  FOREIGN KEY ("generatedForJobId") REFERENCES "JobPosting"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "RecruiterCandidateReview" (
  "id" TEXT NOT NULL,
  "sequentialInterviewId" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "pipelineStatus" "CandidatePipelineStatus" NOT NULL DEFAULT 'NEW',
  "note" TEXT,
  "updatedByUserId" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "RecruiterCandidateReview_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RecruiterCandidateReview_sequentialInterviewId_key"
  ON "RecruiterCandidateReview"("sequentialInterviewId");

CREATE INDEX "RecruiterCandidateReview_clerkOrgId_pipelineStatus_idx"
  ON "RecruiterCandidateReview"("clerkOrgId", "pipelineStatus");

ALTER TABLE "RecruiterCandidateReview"
  ADD CONSTRAINT "RecruiterCandidateReview_sequentialInterviewId_fkey"
  FOREIGN KEY ("sequentialInterviewId") REFERENCES "SequentialInterview"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "RecruiterCandidateCollaborationItem" (
  "id" TEXT NOT NULL,
  "sequentialInterviewId" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "type" "CandidateCollaborationType" NOT NULL,
  "body" TEXT NOT NULL,
  "assignedToUserId" TEXT,
  "resolved" BOOLEAN NOT NULL DEFAULT false,
  "createdByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "RecruiterCandidateCollaborationItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RecruiterCandidateCollaborationItem_clerkOrgId_sequentialInterviewId_createdAt_idx"
  ON "RecruiterCandidateCollaborationItem"("clerkOrgId", "sequentialInterviewId", "createdAt");

CREATE INDEX "RecruiterCandidateCollaborationItem_clerkOrgId_resolved_idx"
  ON "RecruiterCandidateCollaborationItem"("clerkOrgId", "resolved");

ALTER TABLE "RecruiterCandidateCollaborationItem"
  ADD CONSTRAINT "RecruiterCandidateCollaborationItem_sequentialInterviewId_fkey"
  FOREIGN KEY ("sequentialInterviewId") REFERENCES "SequentialInterview"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AuditLog" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AuditLog_clerkOrgId_createdAt_idx"
  ON "AuditLog"("clerkOrgId", "createdAt");

CREATE INDEX "AuditLog_clerkOrgId_targetType_targetId_idx"
  ON "AuditLog"("clerkOrgId", "targetType", "targetId");

CREATE TABLE "RecruiterCommunication" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "jobId" TEXT,
  "sequentialInterviewId" TEXT,
  "candidateEmail" TEXT NOT NULL,
  "type" "RecruiterCommunicationType" NOT NULL,
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "sentByUserId" TEXT NOT NULL,
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "RecruiterCommunication_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RecruiterCommunication_clerkOrgId_jobId_sentAt_idx"
  ON "RecruiterCommunication"("clerkOrgId", "jobId", "sentAt");

CREATE INDEX "RecruiterCommunication_clerkOrgId_sequentialInterviewId_sentAt_idx"
  ON "RecruiterCommunication"("clerkOrgId", "sequentialInterviewId", "sentAt");

ALTER TABLE "RecruiterCommunication"
  ADD CONSTRAINT "RecruiterCommunication_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "RecruiterCommunication"
  ADD CONSTRAINT "RecruiterCommunication_sequentialInterviewId_fkey"
  FOREIGN KEY ("sequentialInterviewId") REFERENCES "SequentialInterview"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "RecruiterOrgSettings" (
  "clerkOrgId" TEXT NOT NULL,
  "retentionDays" INTEGER NOT NULL DEFAULT 365,
  "transcriptVisibility" "TranscriptVisibility" NOT NULL DEFAULT 'RECRUITERS',
  "exportEnabled" BOOLEAN NOT NULL DEFAULT true,
  "requireScorecard" BOOLEAN NOT NULL DEFAULT false,
  "updatedByUserId" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "RecruiterOrgSettings_pkey" PRIMARY KEY ("clerkOrgId")
);

CREATE TABLE "AtsIntegration" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "provider" "AtsProvider" NOT NULL,
  "status" "IntegrationStatus" NOT NULL DEFAULT 'DISCONNECTED',
  "externalTenantId" TEXT,
  "lastSyncAt" TIMESTAMP(3),
  "createdByUserId" TEXT NOT NULL,
  "updatedByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "AtsIntegration_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AtsIntegration_clerkOrgId_provider_key"
  ON "AtsIntegration"("clerkOrgId", "provider");

CREATE INDEX "AtsIntegration_clerkOrgId_status_idx"
  ON "AtsIntegration"("clerkOrgId", "status");
