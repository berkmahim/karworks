-- DropIndex
DROP INDEX "CvAnalysis_userId_key";

-- CreateIndex
CREATE INDEX "CvAnalysis_userId_createdAt_idx" ON "CvAnalysis"("userId", "createdAt");
