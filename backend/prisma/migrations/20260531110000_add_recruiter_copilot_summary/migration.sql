-- Add cached recruiter-copilot decision-support output to candidate flows.
-- The payload is advisory AI text and is regenerated on demand.
ALTER TABLE "SequentialInterview"
  ADD COLUMN "copilotSummary" JSONB,
  ADD COLUMN "copilotSummaryAt" TIMESTAMP(3);
