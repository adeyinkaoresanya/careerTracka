/*
  Warnings:

  - You are about to drop the column `experienceLevel` on the `WorkEntry` table. All the data in the column will be lost.
  - You are about to drop the column `industry` on the `WorkEntry` table. All the data in the column will be lost.
  - You are about to drop the column `jobRole` on the `WorkEntry` table. All the data in the column will be lost.
  - Added the required column `professionalRoleId` to the `WorkEntry` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "WorkEntry" DROP COLUMN "experienceLevel",
DROP COLUMN "industry",
DROP COLUMN "jobRole",
ADD COLUMN     "professionalRoleId" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "ProfessionalRole" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "professionalLevel" TEXT,
    "industry" TEXT,
    "employmentType" TEXT,
    "organization" TEXT,
    "description" TEXT,
    "responsibilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfessionalRole_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProfessionalRole_userId_idx" ON "ProfessionalRole"("userId");

-- AddForeignKey
ALTER TABLE "ProfessionalRole" ADD CONSTRAINT "ProfessionalRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkEntry" ADD CONSTRAINT "WorkEntry_professionalRoleId_fkey" FOREIGN KEY ("professionalRoleId") REFERENCES "ProfessionalRole"("id") ON DELETE CASCADE ON UPDATE CASCADE;
