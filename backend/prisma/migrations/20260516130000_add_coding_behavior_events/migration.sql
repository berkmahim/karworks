-- Lightweight anti-cheat signal on CodingSubmission rows.
--
-- Nullable Json column — the frontend writes `[{ type, at, chars?,
-- durationMs?, language? }]` per submission so we can later surface
-- "candidate pasted 240 chars 3 seconds before final submit" on the
-- recruiter dashboard.
--
-- Not a detector: just observability. Old rows stay null; older
-- clients that don't send the payload also stay null. No back-fill.

ALTER TABLE "CodingSubmission"
  ADD COLUMN "behaviorEvents" JSONB;
