-- CreateEnum
CREATE TYPE "InterviewTopic" AS ENUM ('REACT', 'JAVASCRIPT', 'FRONTEND', 'BACKEND', 'ARCHITECTURE', 'JAVA_BACKEND');

-- CreateEnum
CREATE TYPE "InterviewDifficulty" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- AlterTable
ALTER TABLE "Interview" ADD COLUMN     "difficulty" "InterviewDifficulty",
ADD COLUMN     "topic" "InterviewTopic";
