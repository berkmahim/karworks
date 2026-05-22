-- Recruiter panel — Phase 1: multi-tenancy + job posting redesign
-- See docs/recruiter-panel.md for the design rationale.

-- ── JobPosting redesign ────────────────────────────────────────────────────
-- Repurpose the recruiter-authored posting into the magic-link / pipeline unit.
-- `companyId` (a recruiter userId FK) becomes `createdByUserId`; tenant
-- isolation moves to the new `clerkOrgId`. `aiPrompt` is dropped in favour of
-- structured fields (description / seniority / stages / track hints).
ALTER TABLE "JobPosting" DROP CONSTRAINT IF EXISTS "JobPosting_companyId_fkey";
ALTER TABLE "JobPosting" RENAME COLUMN "companyId" TO "createdByUserId";
ALTER TABLE "JobPosting" DROP COLUMN "aiPrompt";

-- New columns. NOT NULL columns are added with a transient default to satisfy
-- any pre-existing rows, then the default is dropped so the application layer
-- must supply a value going forward.
ALTER TABLE "JobPosting" ADD COLUMN "clerkOrgId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "JobPosting" ALTER COLUMN "clerkOrgId" DROP DEFAULT;
ALTER TABLE "JobPosting" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "JobPosting" ALTER COLUMN "description" DROP DEFAULT;
ALTER TABLE "JobPosting" ADD COLUMN "seniority" "InterviewDifficulty" NOT NULL DEFAULT 'MID';
ALTER TABLE "JobPosting" ALTER COLUMN "seniority" DROP DEFAULT;
ALTER TABLE "JobPosting" ADD COLUMN "stages" "InterviewCategory"[];
ALTER TABLE "JobPosting" ADD COLUMN "discipline" "Discipline";
ALTER TABLE "JobPosting" ADD COLUMN "specialization" "Specialization";
ALTER TABLE "JobPosting" ADD COLUMN "codingLanguage" TEXT;
ALTER TABLE "JobPosting" ADD COLUMN "language" TEXT;

UPDATE "JobPosting"
  SET "stages" = ARRAY['TECHNICAL']::"InterviewCategory"[]
  WHERE "stages" IS NULL;

ALTER TABLE "JobPosting" ALTER COLUMN "stages" SET NOT NULL;

ALTER TABLE "JobPosting"
  ADD CONSTRAINT "JobPosting_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "JobPosting_clerkOrgId_status_idx" ON "JobPosting"("clerkOrgId", "status");

-- ── Interview: tenant tag for the recruiter leaderboard ─────────────────────
ALTER TABLE "Interview" ADD COLUMN "clerkOrgId" TEXT;
CREATE INDEX "Interview_clerkOrgId_jobId_idx" ON "Interview"("clerkOrgId", "jobId");

-- ── SequentialInterview: configurable stage subset + magic-link context ─────
-- Stage id columns become nullable so a flow can omit a stage the recruiter
-- did not configure. Legacy self-serve rows always ran all three.
ALTER TABLE "SequentialInterview" ALTER COLUMN "hrInterviewId" DROP NOT NULL;
ALTER TABLE "SequentialInterview" ALTER COLUMN "technicalInterviewId" DROP NOT NULL;
ALTER TABLE "SequentialInterview" ALTER COLUMN "codingInterviewId" DROP NOT NULL;

ALTER TABLE "SequentialInterview" ADD COLUMN "stages" "InterviewCategory"[];
ALTER TABLE "SequentialInterview" ADD COLUMN "jobId" TEXT;
ALTER TABLE "SequentialInterview" ADD COLUMN "clerkOrgId" TEXT;

-- Backfill legacy rows: every pre-existing flow ran the full HR→Tech→Coding set.
UPDATE "SequentialInterview"
  SET "stages" = ARRAY['HR', 'TECHNICAL', 'LIVE_CODING']::"InterviewCategory"[]
  WHERE "stages" IS NULL;

ALTER TABLE "SequentialInterview" ALTER COLUMN "stages" SET NOT NULL;

ALTER TABLE "SequentialInterview"
  ADD CONSTRAINT "SequentialInterview_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "SequentialInterview_clerkOrgId_jobId_idx" ON "SequentialInterview"("clerkOrgId", "jobId");
