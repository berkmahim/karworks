-- User first-run onboarding tour state (additive, nullable JSON).
ALTER TABLE "User" ADD COLUMN "onboarding" JSONB;
