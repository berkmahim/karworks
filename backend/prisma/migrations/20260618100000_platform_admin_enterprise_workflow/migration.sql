-- Platform admin email-first identity, platform operations, and Enterprise workflow.

CREATE TYPE "UserAccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE "PlatformAdminStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED');
CREATE TYPE "OrganizationAccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE "EnterpriseAccountStatus" AS ENUM (
  'LEAD',
  'QUALIFIED',
  'PROPOSAL',
  'CONTRACTING',
  'ONBOARDING',
  'ACTIVE',
  'PAUSED',
  'CLOSED_LOST',
  'CHURNED'
);
CREATE TYPE "EnterpriseTaskStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'DONE', 'BLOCKED');
CREATE TYPE "EnterpriseApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
CREATE TYPE "EnterpriseActivityType" AS ENUM (
  'NOTE',
  'STATUS_CHANGE',
  'TASK_CREATE',
  'TASK_UPDATE',
  'APPROVAL_CREATE',
  'APPROVAL_DECISION',
  'ORG_LINKED',
  'CONFIG_APPLIED',
  'OWNER_ASSIGNED'
);

ALTER TYPE "PlatformAdminRole" ADD VALUE IF NOT EXISTS 'OPERATIONS';
ALTER TYPE "PlatformAdminRole" ADD VALUE IF NOT EXISTS 'SALES';

ALTER TABLE "User"
  ADD COLUMN "status" "UserAccountStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "suspendedAt" TIMESTAMP(3),
  ADD COLUMN "suspensionReason" TEXT,
  ADD COLUMN "suspendedByAdminId" TEXT;

ALTER TABLE "PlatformAdmin"
  ALTER COLUMN "clerkUserId" DROP NOT NULL,
  ADD COLUMN "status" "PlatformAdminStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "invitationId" TEXT,
  ADD COLUMN "invitationSentAt" TIMESTAMP(3),
  ADD COLUMN "invitationAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "suspendedAt" TIMESTAMP(3),
  ADD COLUMN "suspensionReason" TEXT,
  ADD COLUMN "updatedByAdminId" TEXT;

ALTER TABLE "PlatformAdmin" RENAME COLUMN "createdBy" TO "createdByAdminId";

CREATE UNIQUE INDEX "PlatformAdmin_email_key" ON "PlatformAdmin"("email");
CREATE INDEX "PlatformAdmin_status_idx" ON "PlatformAdmin"("status");
CREATE INDEX "PlatformAdmin_email_idx" ON "PlatformAdmin"("email");

ALTER TABLE "RecruiterOrgSettings"
  ADD COLUMN "status" "OrganizationAccountStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "suspendedAt" TIMESTAMP(3),
  ADD COLUMN "suspensionReason" TEXT,
  ADD COLUMN "suspendedByAdminId" TEXT;

ALTER TABLE "JobPosting"
  ADD COLUMN "adminLocked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "adminLockReason" TEXT,
  ADD COLUMN "adminLockedByAdminId" TEXT,
  ADD COLUMN "adminLockedAt" TIMESTAMP(3);

ALTER TABLE "AuditLog"
  ADD COLUMN "actorAdminId" TEXT,
  ADD COLUMN "actorEmail" TEXT;

CREATE INDEX "AuditLog_actorAdminId_createdAt_idx" ON "AuditLog"("actorAdminId", "createdAt");

CREATE TABLE "EnterpriseAccount" (
  "id" TEXT NOT NULL,
  "companyName" TEXT NOT NULL,
  "status" "EnterpriseAccountStatus" NOT NULL DEFAULT 'LEAD',
  "ownerAdminId" TEXT,
  "clerkOrgId" TEXT,
  "primaryContactEmail" TEXT,
  "primaryContactName" TEXT,
  "notes" TEXT,
  "desiredSeatLimit" INTEGER,
  "desiredRetentionDays" INTEGER,
  "desiredTranscriptVisibility" "TranscriptVisibility",
  "desiredExportEnabled" BOOLEAN,
  "desiredRequireScorecard" BOOLEAN,
  "desiredConfig" JSONB,
  "createdByAdminId" TEXT,
  "updatedByAdminId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseAccount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EnterpriseTask" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "status" "EnterpriseTaskStatus" NOT NULL DEFAULT 'OPEN',
  "assignedToAdminId" TEXT,
  "dueAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdByAdminId" TEXT,
  "updatedByAdminId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseTask_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EnterpriseApproval" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "status" "EnterpriseApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "requestedByAdminId" TEXT,
  "decidedByAdminId" TEXT,
  "decisionNote" TEXT,
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseApproval_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EnterpriseActivity" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "actorAdminId" TEXT,
  "actorEmail" TEXT,
  "type" "EnterpriseActivityType" NOT NULL,
  "message" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EnterpriseActivity_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnterpriseAccount_clerkOrgId_key" ON "EnterpriseAccount"("clerkOrgId");
CREATE INDEX "EnterpriseAccount_status_updatedAt_idx" ON "EnterpriseAccount"("status", "updatedAt");
CREATE INDEX "EnterpriseAccount_ownerAdminId_updatedAt_idx" ON "EnterpriseAccount"("ownerAdminId", "updatedAt");
CREATE INDEX "EnterpriseAccount_companyName_idx" ON "EnterpriseAccount"("companyName");
CREATE INDEX "EnterpriseTask_accountId_status_idx" ON "EnterpriseTask"("accountId", "status");
CREATE INDEX "EnterpriseTask_assignedToAdminId_status_idx" ON "EnterpriseTask"("assignedToAdminId", "status");
CREATE INDEX "EnterpriseApproval_accountId_status_idx" ON "EnterpriseApproval"("accountId", "status");
CREATE INDEX "EnterpriseActivity_accountId_createdAt_idx" ON "EnterpriseActivity"("accountId", "createdAt");

ALTER TABLE "EnterpriseTask"
  ADD CONSTRAINT "EnterpriseTask_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "EnterpriseAccount"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EnterpriseApproval"
  ADD CONSTRAINT "EnterpriseApproval_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "EnterpriseAccount"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EnterpriseActivity"
  ADD CONSTRAINT "EnterpriseActivity_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "EnterpriseAccount"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
