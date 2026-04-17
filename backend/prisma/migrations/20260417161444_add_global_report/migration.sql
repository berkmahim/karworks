-- CreateTable
CREATE TABLE "GlobalReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "technicalIdentity" TEXT NOT NULL,
    "skillMatrix" JSONB NOT NULL,
    "growthGap" JSONB NOT NULL,
    "roadmap" TEXT[],
    "executiveSummary" TEXT NOT NULL,
    "averageCvScore" INTEGER NOT NULL,
    "averageInterviewScore" INTEGER NOT NULL,
    "averageOverallScore" INTEGER NOT NULL,
    "interviewCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GlobalReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GlobalReport_userId_key" ON "GlobalReport"("userId");

-- AddForeignKey
ALTER TABLE "GlobalReport" ADD CONSTRAINT "GlobalReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
