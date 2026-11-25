/*
  Warnings:

  - You are about to drop the column `organization` on the `ProfessionalRole` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "ProfessionalRole" DROP COLUMN "organization",
ADD COLUMN     "organisation" TEXT;
