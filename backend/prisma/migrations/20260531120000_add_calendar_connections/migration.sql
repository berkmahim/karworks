-- Calendar OAuth connections for recruiter-owned Google/Microsoft calendar sync.
CREATE TYPE "CalendarProvider" AS ENUM ('GOOGLE', 'MICROSOFT');

ALTER TABLE "InterviewSchedule"
  ADD COLUMN "calendarProvider" "CalendarProvider",
  ADD COLUMN "calendarEventId" TEXT;

CREATE TABLE "CalendarConnection" (
  "id" TEXT NOT NULL,
  "clerkOrgId" TEXT NOT NULL,
  "clerkUserId" TEXT NOT NULL,
  "provider" "CalendarProvider" NOT NULL,
  "encryptedTokens" TEXT NOT NULL,
  "calendarId" TEXT,
  "email" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "CalendarConnection_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CalendarConnection_clerkUserId_provider_key"
  ON "CalendarConnection"("clerkUserId", "provider");

CREATE INDEX "CalendarConnection_clerkOrgId_provider_idx"
  ON "CalendarConnection"("clerkOrgId", "provider");
