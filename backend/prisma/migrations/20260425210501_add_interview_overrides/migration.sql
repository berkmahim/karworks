-- AlterTable
ALTER TABLE "Interview" ADD COLUMN     "languageOverride" TEXT,
ADD COLUMN     "seniorityOverride" TEXT,
ADD COLUMN     "targetRoleOverride" TEXT,
ADD COLUMN     "techStackOverride" TEXT[] DEFAULT ARRAY[]::TEXT[];
