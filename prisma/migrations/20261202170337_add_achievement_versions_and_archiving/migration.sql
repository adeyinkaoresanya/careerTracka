-- AlterTable
ALTER TABLE "Achievement" ADD COLUMN     "archivedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AchievementVersion" (
    "id" TEXT NOT NULL,
    "achievementId" TEXT NOT NULL,
    "statement" TEXT NOT NULL,
    "skills" JSONB NOT NULL,
    "feedback" TEXT,
    "version" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AchievementVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AchievementVersion_achievementId_idx" ON "AchievementVersion"("achievementId");

-- CreateIndex
CREATE UNIQUE INDEX "AchievementVersion_achievementId_version_key" ON "AchievementVersion"("achievementId", "version");

-- AddForeignKey
ALTER TABLE "AchievementVersion" ADD CONSTRAINT "AchievementVersion_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES "Achievement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
