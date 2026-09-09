/*
  Warnings:

  - Added the required column `memberName` to the `Meter` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Meter" ADD COLUMN     "memberName" TEXT NOT NULL,
ADD COLUMN     "phone" TEXT;
