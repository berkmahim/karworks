-- Recruiter ops: reusable org-scoped candidate email templates.
-- Additive only. Reuses the existing RecruiterCommunicationType enum.

-- CreateTable
CREATE TABLE "EmailTemplate" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "createdByUserId" TEXT NOT NULL,
  "type" "RecruiterCommunicationType" NOT NULL,
  "name" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmailTemplate_clerkOrgId_type_idx" ON "EmailTemplate"("clerkOrgId", "type");
