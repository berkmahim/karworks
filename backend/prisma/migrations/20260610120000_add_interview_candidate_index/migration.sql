-- Candidate dashboard hot path: "my interviews" filters Interview by
-- candidateId (newest-first). The relation's scalar FK is not auto-indexed in
-- Postgres, so this query previously seq-scanned a table that grows with every
-- interview platform-wide.
--
-- NOTE: on a large existing production table, prefer applying this out-of-band
-- as `CREATE INDEX CONCURRENTLY` (which cannot run inside Prisma's migration
-- transaction) to avoid a write lock during deploy.
CREATE INDEX "Interview_candidateId_createdAt_idx" ON "Interview"("candidateId", "createdAt");
