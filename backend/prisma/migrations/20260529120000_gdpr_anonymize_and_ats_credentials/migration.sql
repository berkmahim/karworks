-- GDPR self-service soft-delete marker + encrypted ATS credentials at rest.
-- Additive only — every column is nullable so existing rows are unaffected.

-- GDPR: marks a User row whose PII has been scrubbed in place (soft delete).
ALTER TABLE "User"
  ADD COLUMN "anonymizedAt" TIMESTAMP(3);

-- ATS: AES-256-GCM ciphertext of provider credentials + last error reason.
ALTER TABLE "AtsIntegration"
  ADD COLUMN "encryptedCredentials" TEXT,
  ADD COLUMN "lastError" TEXT;
