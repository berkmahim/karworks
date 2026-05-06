-- Persist the ElevenLabs conversationId on Interview so the replay page can
-- pull transcript + audio from ElevenLabs on demand without forcing the
-- candidate to wait for a fresh poll.
--
-- Nullable because rows produced before this column existed (and PENDING
-- rows that never reached evaluation) won't have one.

ALTER TABLE "Interview"
  ADD COLUMN "conversationId" TEXT;
