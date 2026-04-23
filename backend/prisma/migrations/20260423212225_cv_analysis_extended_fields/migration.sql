-- AlterTable
ALTER TABLE "CvAnalysis" ADD COLUMN     "atsMissingKeywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "atsScore" INTEGER,
ADD COLUMN     "linkedinOptimization" JSONB,
ADD COLUMN     "portfolioIdeas" JSONB,
ADD COLUMN     "redFlags" JSONB,
ADD COLUMN     "starStories" JSONB;
