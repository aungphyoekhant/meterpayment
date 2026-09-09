/*
  Warnings:

  - You are about to drop the column `orderId` on the `Payment` table. All the data in the column will be lost.
  - You are about to drop the column `qr` on the `Payment` table. All the data in the column will be lost.
  - You are about to drop the column `transactionRefId` on the `Payment` table. All the data in the column will be lost.
  - You are about to drop the column `vendorQrRefId` on the `Payment` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "Payment_orderId_idx";

-- DropIndex
DROP INDEX "Payment_orderId_key";

-- DropIndex
DROP INDEX "Payment_transactionRefId_key";

-- AlterTable
ALTER TABLE "Payment" DROP COLUMN "orderId",
DROP COLUMN "qr",
DROP COLUMN "transactionRefId",
DROP COLUMN "vendorQrRefId";
