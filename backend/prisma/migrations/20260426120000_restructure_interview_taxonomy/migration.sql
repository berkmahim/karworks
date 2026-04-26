-- Restructure interview taxonomy from a flat `InterviewTopic` enum into a
-- two-level Discipline → Specialization hierarchy.
--
-- Existing rows (any) are migrated as follows:
--   InterviewTopic.REACT        → (FRONTEND, REACT)
--   InterviewTopic.JAVASCRIPT   → (FRONTEND, JAVASCRIPT)
--   InterviewTopic.FRONTEND     → (FRONTEND, GENERAL_FRONTEND)
--   InterviewTopic.BACKEND      → (BACKEND, GENERAL_BACKEND)
--   InterviewTopic.ARCHITECTURE → (SYSTEM_DESIGN, GENERAL_SYSTEM_DESIGN)
--   InterviewTopic.JAVA_BACKEND → (BACKEND, JAVA_SPRING)

-- ── 1. Create new enums ──────────────────────────────────────────────────
CREATE TYPE "Discipline" AS ENUM (
    'FRONTEND',
    'BACKEND',
    'FULLSTACK',
    'MOBILE',
    'DEVOPS',
    'DATA',
    'SYSTEM_DESIGN'
);

CREATE TYPE "Specialization" AS ENUM (
    'GENERAL_FRONTEND',
    'REACT',
    'VUE',
    'ANGULAR',
    'NEXTJS',
    'JAVASCRIPT',
    'TYPESCRIPT',
    'GENERAL_BACKEND',
    'NODEJS',
    'JAVA_SPRING',
    'PYTHON_DJANGO',
    'PYTHON_FASTAPI',
    'GO_BACKEND',
    'DOTNET',
    'GENERAL_FULLSTACK',
    'MERN_STACK',
    'NEXT_FULLSTACK',
    'GENERAL_MOBILE',
    'IOS_SWIFT',
    'ANDROID_KOTLIN',
    'REACT_NATIVE',
    'FLUTTER',
    'GENERAL_DEVOPS',
    'KUBERNETES',
    'AWS_CLOUD',
    'CI_CD',
    'GENERAL_DATA',
    'SQL_DATABASES',
    'DATA_ENGINEERING',
    'MACHINE_LEARNING',
    'GENERAL_SYSTEM_DESIGN'
);

-- ── 2. Add new columns (nullable so we can backfill before NOT NULL) ─────
ALTER TABLE "Interview"
    ADD COLUMN "discipline"     "Discipline",
    ADD COLUMN "specialization" "Specialization";

-- ── 3. Backfill from the legacy `topic` column ───────────────────────────
UPDATE "Interview"
SET "discipline" = 'FRONTEND'::"Discipline",
    "specialization" = 'REACT'::"Specialization"
WHERE "topic" = 'REACT';

UPDATE "Interview"
SET "discipline" = 'FRONTEND'::"Discipline",
    "specialization" = 'JAVASCRIPT'::"Specialization"
WHERE "topic" = 'JAVASCRIPT';

UPDATE "Interview"
SET "discipline" = 'FRONTEND'::"Discipline",
    "specialization" = 'GENERAL_FRONTEND'::"Specialization"
WHERE "topic" = 'FRONTEND';

UPDATE "Interview"
SET "discipline" = 'BACKEND'::"Discipline",
    "specialization" = 'GENERAL_BACKEND'::"Specialization"
WHERE "topic" = 'BACKEND';

UPDATE "Interview"
SET "discipline" = 'SYSTEM_DESIGN'::"Discipline",
    "specialization" = 'GENERAL_SYSTEM_DESIGN'::"Specialization"
WHERE "topic" = 'ARCHITECTURE';

UPDATE "Interview"
SET "discipline" = 'BACKEND'::"Discipline",
    "specialization" = 'JAVA_SPRING'::"Specialization"
WHERE "topic" = 'JAVA_BACKEND';

-- ── 4. Drop the legacy column + enum ─────────────────────────────────────
ALTER TABLE "Interview" DROP COLUMN "topic";
DROP TYPE "InterviewTopic";
