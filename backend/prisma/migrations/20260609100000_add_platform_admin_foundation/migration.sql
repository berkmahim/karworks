-- Platform admin foundation: roster, settings, and interview moderation flags.

CREATE TYPE "PlatformAdminRole" AS ENUM ('SUPER_ADMIN', 'SUPPORT');

CREATE TABLE "PlatformAdmin" (
  "id" TEXT NOT NULL,
  "clerkUserId" TEXT NOT NULL,
  "role" "PlatformAdminRole" NOT NULL DEFAULT 'SUPPORT',
  "email" TEXT,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PlatformAdmin_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlatformAdmin_clerkUserId_key" ON "PlatformAdmin"("clerkUserId");
CREATE INDEX "PlatformAdmin_role_idx" ON "PlatformAdmin"("role");

CREATE TABLE "PlatformSetting" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "value" JSONB NOT NULL,
  "updatedBy" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlatformSetting_key_key" ON "PlatformSetting"("key");

ALTER TABLE "Interview"
  ADD COLUMN "flagged" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "flagReason" TEXT;
