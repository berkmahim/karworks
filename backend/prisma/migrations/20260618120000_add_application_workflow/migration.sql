-- ATS-style job application workflow foundation.
-- Additive-only: creates immutable workflow versions, application instances,
-- assignment submission history, reviewer decisions, and product timelines.

CREATE TYPE "ApplicationStatus" AS ENUM (
  'APPLIED',
  'IN_PROGRESS',
  'UNDER_REVIEW',
  'REJECTED',
  'HIRED',
  'WITHDRAWN',
  'ARCHIVED'
);

CREATE TYPE "ApplicationStageKind" AS ENUM (
  'CV_SCREENING',
  'PHONE_SCREENING',
  'HR_INTERVIEW',
  'TECHNICAL_INTERVIEW',
  'CODING_CHALLENGE',
  'ASSIGNMENT',
  'FINAL_INTERVIEW',
  'OFFER',
  'CUSTOM'
);

CREATE TYPE "ApplicationStageStatus" AS ENUM (
  'LOCKED',
  'AVAILABLE',
  'IN_PROGRESS',
  'SUBMITTED',
  'UNDER_REVIEW',
  'PASSED',
  'FAILED',
  'COMPLETED',
  'SKIPPED'
);

CREATE TYPE "StageUnlockMode" AS ENUM (
  'AUTOMATIC',
  'MANUAL',
  'AVAILABLE_FROM_START'
);

CREATE TYPE "StageProgressionTrigger" AS ENUM (
  'ON_COMPLETION',
  'ON_SUBMISSION',
  'ON_APPROVAL'
);

CREATE TYPE "AssignmentSubmissionMode" AS ENUM (
  'FILE_ONLY',
  'LINK_ONLY',
  'FILE_OR_LINK'
);

CREATE TYPE "AssignmentSubmissionStatus" AS ENUM (
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'REVISION_REQUESTED'
);

CREATE TYPE "AssignmentReviewDecision" AS ENUM (
  'APPROVED',
  'REJECTED',
  'REVISION_REQUESTED'
);

CREATE TYPE "ApplicationSource" AS ENUM (
  'PUBLIC_JOB_PAGE',
  'RECRUITER_CREATED',
  'REFERRAL',
  'IMPORTED',
  'EXTERNAL'
);

CREATE TYPE "MalwareScanStatus" AS ENUM (
  'NOT_REQUIRED',
  'PENDING',
  'CLEAN',
  'FLAGGED',
  'FAILED'
);

CREATE TABLE "ApplicationWorkflowVersion" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdByUserId" TEXT NOT NULL,
  "changeSummary" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationWorkflowVersion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApplicationStageDefinition" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "workflowVersionId" TEXT NOT NULL,
  "order" INTEGER NOT NULL,
  "kind" "ApplicationStageKind" NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "unlockMode" "StageUnlockMode" NOT NULL DEFAULT 'AUTOMATIC',
  "progressionTrigger" "StageProgressionTrigger" NOT NULL DEFAULT 'ON_COMPLETION',
  "reviewerUserId" TEXT,
  "assignmentTemplate" JSONB,
  "scorecardTemplate" JSONB,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ApplicationStageDefinition_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JobApplication" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "workflowVersionId" TEXT NOT NULL,
  "candidateId" TEXT,
  "candidateEmail" TEXT NOT NULL,
  "candidateName" TEXT,
  "source" "ApplicationSource" NOT NULL DEFAULT 'PUBLIC_JOB_PAGE',
  "sourceLabel" TEXT,
  "status" "ApplicationStatus" NOT NULL DEFAULT 'APPLIED',
  "active" BOOLEAN NOT NULL DEFAULT true,
  "candidateProfileSnapshot" JSONB,
  "createdByUserId" TEXT,
  "withdrawnAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "JobApplication_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApplicationStageInstance" (
  "id" TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "stageDefinitionId" TEXT,
  "order" INTEGER NOT NULL,
  "kind" "ApplicationStageKind" NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "status" "ApplicationStageStatus" NOT NULL DEFAULT 'LOCKED',
  "unlockMode" "StageUnlockMode" NOT NULL DEFAULT 'AUTOMATIC',
  "progressionTrigger" "StageProgressionTrigger" NOT NULL DEFAULT 'ON_COMPLETION',
  "reviewerUserId" TEXT,
  "scorecardTemplate" JSONB,
  "sequentialInterviewId" TEXT,
  "availableAt" TIMESTAMP(3),
  "startedAt" TIMESTAMP(3),
  "submittedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ApplicationStageInstance_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApplicationAssignment" (
  "id" TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "stageInstanceId" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "requirements" TEXT,
  "deadlineAt" TIMESTAMP(3) NOT NULL,
  "submissionMode" "AssignmentSubmissionMode" NOT NULL,
  "allowedExtensions" TEXT[] NOT NULL,
  "maxFileSizeBytes" INTEGER NOT NULL,
  "revisionsAllowed" BOOLEAN NOT NULL DEFAULT false,
  "maxRevisions" INTEGER,
  "progressionTrigger" "StageProgressionTrigger" NOT NULL DEFAULT 'ON_APPROVAL',
  "reviewerUserId" TEXT,
  "createdByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ApplicationAssignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApplicationAssignmentSubmission" (
  "id" TEXT NOT NULL,
  "assignmentId" TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "stageInstanceId" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "candidateId" TEXT,
  "candidateEmail" TEXT NOT NULL,
  "attempt" INTEGER NOT NULL,
  "linkUrl" TEXT,
  "fileStorageKey" TEXT,
  "fileName" TEXT,
  "fileMimeType" TEXT,
  "fileSizeBytes" INTEGER,
  "fileChecksum" TEXT,
  "malwareScanStatus" "MalwareScanStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
  "status" "AssignmentSubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationAssignmentSubmission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApplicationAssignmentReview" (
  "id" TEXT NOT NULL,
  "assignmentId" TEXT NOT NULL,
  "submissionId" TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "stageInstanceId" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "reviewerUserId" TEXT NOT NULL,
  "decision" "AssignmentReviewDecision" NOT NULL,
  "score" INTEGER,
  "structuredScorecard" JSONB,
  "internalNotes" TEXT,
  "candidateFeedback" TEXT,
  "candidateFeedbackVisible" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationAssignmentReview_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApplicationDeadlineExtension" (
  "id" TEXT NOT NULL,
  "assignmentId" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "oldDeadlineAt" TIMESTAMP(3) NOT NULL,
  "newDeadlineAt" TIMESTAMP(3) NOT NULL,
  "reason" TEXT NOT NULL,
  "extendedByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationDeadlineExtension_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApplicationStageNote" (
  "id" TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "stageInstanceId" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "structuredScorecard" JSONB,
  "internalOnly" BOOLEAN NOT NULL DEFAULT true,
  "createdByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationStageNote_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApplicationActivity" (
  "id" TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "actorUserId" TEXT,
  "actorRole" TEXT,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT,
  "metadata" JSONB,
  "visibleToCandidate" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationActivity_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ApplicationIdempotencyKey" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "targetType" TEXT,
  "targetId" TEXT,
  "response" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApplicationIdempotencyKey_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ApplicationWorkflowVersion_jobId_version_key"
  ON "ApplicationWorkflowVersion"("jobId", "version");
CREATE INDEX "ApplicationWorkflowVersion_clerkOrgId_jobId_isActive_idx"
  ON "ApplicationWorkflowVersion"("clerkOrgId", "jobId", "isActive");

CREATE INDEX "ApplicationStageDefinition_clerkOrgId_jobId_order_idx"
  ON "ApplicationStageDefinition"("clerkOrgId", "jobId", "order");
CREATE INDEX "ApplicationStageDefinition_workflowVersionId_order_idx"
  ON "ApplicationStageDefinition"("workflowVersionId", "order");

CREATE INDEX "JobApplication_clerkOrgId_jobId_status_idx"
  ON "JobApplication"("clerkOrgId", "jobId", "status");
CREATE INDEX "JobApplication_clerkOrgId_candidateEmail_idx"
  ON "JobApplication"("clerkOrgId", "candidateEmail");
CREATE INDEX "JobApplication_candidateId_updatedAt_idx"
  ON "JobApplication"("candidateId", "updatedAt");
CREATE INDEX "JobApplication_workflowVersionId_idx"
  ON "JobApplication"("workflowVersionId");
CREATE UNIQUE INDEX "JobApplication_active_candidate_job_idx"
  ON "JobApplication"("jobId", "candidateEmail")
  WHERE "active" = true;

CREATE UNIQUE INDEX "ApplicationStageInstance_sequentialInterviewId_key"
  ON "ApplicationStageInstance"("sequentialInterviewId");
CREATE INDEX "ApplicationStageInstance_clerkOrgId_applicationId_order_idx"
  ON "ApplicationStageInstance"("clerkOrgId", "applicationId", "order");
CREATE INDEX "ApplicationStageInstance_clerkOrgId_status_idx"
  ON "ApplicationStageInstance"("clerkOrgId", "status");
CREATE INDEX "ApplicationStageInstance_reviewerUserId_status_idx"
  ON "ApplicationStageInstance"("reviewerUserId", "status");

CREATE INDEX "ApplicationAssignment_clerkOrgId_applicationId_idx"
  ON "ApplicationAssignment"("clerkOrgId", "applicationId");
CREATE INDEX "ApplicationAssignment_clerkOrgId_deadlineAt_idx"
  ON "ApplicationAssignment"("clerkOrgId", "deadlineAt");
CREATE INDEX "ApplicationAssignment_reviewerUserId_deadlineAt_idx"
  ON "ApplicationAssignment"("reviewerUserId", "deadlineAt");

CREATE UNIQUE INDEX "ApplicationAssignmentSubmission_assignmentId_attempt_key"
  ON "ApplicationAssignmentSubmission"("assignmentId", "attempt");
CREATE INDEX "ApplicationAssignmentSubmission_clerkOrgId_applicationId_submittedAt_idx"
  ON "ApplicationAssignmentSubmission"("clerkOrgId", "applicationId", "submittedAt");
CREATE INDEX "ApplicationAssignmentSubmission_candidateId_submittedAt_idx"
  ON "ApplicationAssignmentSubmission"("candidateId", "submittedAt");

CREATE INDEX "ApplicationAssignmentReview_clerkOrgId_applicationId_createdAt_idx"
  ON "ApplicationAssignmentReview"("clerkOrgId", "applicationId", "createdAt");
CREATE INDEX "ApplicationAssignmentReview_reviewerUserId_createdAt_idx"
  ON "ApplicationAssignmentReview"("reviewerUserId", "createdAt");

CREATE INDEX "ApplicationDeadlineExtension_clerkOrgId_assignmentId_createdAt_idx"
  ON "ApplicationDeadlineExtension"("clerkOrgId", "assignmentId", "createdAt");

CREATE INDEX "ApplicationStageNote_clerkOrgId_applicationId_createdAt_idx"
  ON "ApplicationStageNote"("clerkOrgId", "applicationId", "createdAt");
CREATE INDEX "ApplicationStageNote_clerkOrgId_stageInstanceId_idx"
  ON "ApplicationStageNote"("clerkOrgId", "stageInstanceId");

CREATE INDEX "ApplicationActivity_clerkOrgId_applicationId_createdAt_idx"
  ON "ApplicationActivity"("clerkOrgId", "applicationId", "createdAt");
CREATE INDEX "ApplicationActivity_clerkOrgId_type_createdAt_idx"
  ON "ApplicationActivity"("clerkOrgId", "type", "createdAt");

CREATE UNIQUE INDEX "ApplicationIdempotencyKey_clerkOrgId_scope_key_key"
  ON "ApplicationIdempotencyKey"("clerkOrgId", "scope", "key");
CREATE INDEX "ApplicationIdempotencyKey_clerkOrgId_createdAt_idx"
  ON "ApplicationIdempotencyKey"("clerkOrgId", "createdAt");

ALTER TABLE "ApplicationWorkflowVersion"
  ADD CONSTRAINT "ApplicationWorkflowVersion_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ApplicationStageDefinition"
  ADD CONSTRAINT "ApplicationStageDefinition_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApplicationStageDefinition"
  ADD CONSTRAINT "ApplicationStageDefinition_workflowVersionId_fkey"
  FOREIGN KEY ("workflowVersionId") REFERENCES "ApplicationWorkflowVersion"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "JobApplication"
  ADD CONSTRAINT "JobApplication_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobApplication"
  ADD CONSTRAINT "JobApplication_workflowVersionId_fkey"
  FOREIGN KEY ("workflowVersionId") REFERENCES "ApplicationWorkflowVersion"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "JobApplication"
  ADD CONSTRAINT "JobApplication_candidateId_fkey"
  FOREIGN KEY ("candidateId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ApplicationStageInstance"
  ADD CONSTRAINT "ApplicationStageInstance_applicationId_fkey"
  FOREIGN KEY ("applicationId") REFERENCES "JobApplication"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApplicationStageInstance"
  ADD CONSTRAINT "ApplicationStageInstance_stageDefinitionId_fkey"
  FOREIGN KEY ("stageDefinitionId") REFERENCES "ApplicationStageDefinition"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ApplicationStageInstance"
  ADD CONSTRAINT "ApplicationStageInstance_sequentialInterviewId_fkey"
  FOREIGN KEY ("sequentialInterviewId") REFERENCES "SequentialInterview"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ApplicationAssignment"
  ADD CONSTRAINT "ApplicationAssignment_applicationId_fkey"
  FOREIGN KEY ("applicationId") REFERENCES "JobApplication"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApplicationAssignment"
  ADD CONSTRAINT "ApplicationAssignment_stageInstanceId_fkey"
  FOREIGN KEY ("stageInstanceId") REFERENCES "ApplicationStageInstance"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ApplicationAssignmentSubmission"
  ADD CONSTRAINT "ApplicationAssignmentSubmission_assignmentId_fkey"
  FOREIGN KEY ("assignmentId") REFERENCES "ApplicationAssignment"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApplicationAssignmentSubmission"
  ADD CONSTRAINT "ApplicationAssignmentSubmission_applicationId_fkey"
  FOREIGN KEY ("applicationId") REFERENCES "JobApplication"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApplicationAssignmentSubmission"
  ADD CONSTRAINT "ApplicationAssignmentSubmission_stageInstanceId_fkey"
  FOREIGN KEY ("stageInstanceId") REFERENCES "ApplicationStageInstance"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ApplicationAssignmentReview"
  ADD CONSTRAINT "ApplicationAssignmentReview_assignmentId_fkey"
  FOREIGN KEY ("assignmentId") REFERENCES "ApplicationAssignment"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApplicationAssignmentReview"
  ADD CONSTRAINT "ApplicationAssignmentReview_submissionId_fkey"
  FOREIGN KEY ("submissionId") REFERENCES "ApplicationAssignmentSubmission"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApplicationAssignmentReview"
  ADD CONSTRAINT "ApplicationAssignmentReview_applicationId_fkey"
  FOREIGN KEY ("applicationId") REFERENCES "JobApplication"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApplicationAssignmentReview"
  ADD CONSTRAINT "ApplicationAssignmentReview_stageInstanceId_fkey"
  FOREIGN KEY ("stageInstanceId") REFERENCES "ApplicationStageInstance"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ApplicationDeadlineExtension"
  ADD CONSTRAINT "ApplicationDeadlineExtension_assignmentId_fkey"
  FOREIGN KEY ("assignmentId") REFERENCES "ApplicationAssignment"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ApplicationStageNote"
  ADD CONSTRAINT "ApplicationStageNote_applicationId_fkey"
  FOREIGN KEY ("applicationId") REFERENCES "JobApplication"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApplicationStageNote"
  ADD CONSTRAINT "ApplicationStageNote_stageInstanceId_fkey"
  FOREIGN KEY ("stageInstanceId") REFERENCES "ApplicationStageInstance"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ApplicationActivity"
  ADD CONSTRAINT "ApplicationActivity_applicationId_fkey"
  FOREIGN KEY ("applicationId") REFERENCES "JobApplication"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
