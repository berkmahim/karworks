-- Persist Clerk organization membership snapshots for soft seat tracking and
-- near-real-time revocation visibility. Additive only.
CREATE TABLE "OrgMember" (
  "clerkOrgId" TEXT NOT NULL,
  "clerkUserId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "email" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "OrgMember_pkey" PRIMARY KEY ("clerkOrgId", "clerkUserId")
);

CREATE INDEX "OrgMember_clerkOrgId_role_idx"
  ON "OrgMember"("clerkOrgId", "role");

ALTER TABLE "OrgMember"
  ADD CONSTRAINT "OrgMember_clerkUserId_fkey"
  FOREIGN KEY ("clerkUserId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RecruiterOrgSettings"
  ADD COLUMN "seatLimit" INTEGER;
