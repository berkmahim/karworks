-- Add SYSTEM_DESIGN to the InterviewCategory enum.
--
-- Whiteboard-style architecture interview type. Discipline + specialization
-- stay null on these rows — the dynamic plan generator drives subarea
-- selection based on the JD and candidate seniority instead. Existing rows
-- are unaffected (default is still TECHNICAL).

ALTER TYPE "InterviewCategory" ADD VALUE IF NOT EXISTS 'SYSTEM_DESIGN';
