-- Records which engine produced a `CvAnalysis` row so the UI can flag mock
-- fallbacks. `gemini` default keeps historical rows rendering without a
-- "this is a placeholder" banner. New rows from the deterministic mock
-- pathway will set source='mock'.

ALTER TABLE "CvAnalysis"
  ADD COLUMN "source" TEXT NOT NULL DEFAULT 'gemini';
