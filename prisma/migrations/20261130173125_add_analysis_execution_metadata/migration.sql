/*
  Warnings:

  - You are about to drop the column `model` on the `AnalysisSession` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "AnalysisSession" DROP COLUMN "model",
ADD COLUMN     "metadata" JSONB;
