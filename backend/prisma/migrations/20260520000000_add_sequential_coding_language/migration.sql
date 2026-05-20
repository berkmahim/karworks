-- Preferred programming language for the coding stage of a sequential
-- pipeline. Captured on the pipeline-setup page so the editor opens in
-- the candidate's choice when they reach the coding stage. Null falls
-- back to JavaScript on read; the column is intentionally a free-text
-- String (validated to javascript|typescript|python at the DTO layer)
-- rather than an enum, so adding a new language never needs a
-- migration just to widen the type.

ALTER TABLE "SequentialInterview"
  ADD COLUMN "codingLanguage" TEXT;
