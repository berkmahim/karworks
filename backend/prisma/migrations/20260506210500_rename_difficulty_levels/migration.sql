-- Rename InterviewDifficulty enum values to industry-standard job levels.
--
-- BEGINNER     → JUNIOR  (closest equivalent — INTERN is reserved for the
--                          "I haven't shipped production code yet" tier)
-- INTERMEDIATE → MID
-- ADVANCED     → SENIOR  (STAFF is new and only set on fresh sessions)
--
-- We rewrite the Postgres enum in place rather than dropping/recreating to
-- preserve all existing Interview rows. ALTER TYPE ... RENAME VALUE has
-- been available since Postgres 10.

-- 1. Add the new values that don't have an old counterpart.
ALTER TYPE "InterviewDifficulty" ADD VALUE IF NOT EXISTS 'INTERN';
ALTER TYPE "InterviewDifficulty" ADD VALUE IF NOT EXISTS 'STAFF';

-- 2. Rename the old values to the new ones in place. Existing Interview
--    rows automatically pick up the new label because Postgres stores
--    enum slot ids, not strings.
ALTER TYPE "InterviewDifficulty" RENAME VALUE 'BEGINNER' TO 'JUNIOR';
ALTER TYPE "InterviewDifficulty" RENAME VALUE 'INTERMEDIATE' TO 'MID';
ALTER TYPE "InterviewDifficulty" RENAME VALUE 'ADVANCED' TO 'SENIOR';
