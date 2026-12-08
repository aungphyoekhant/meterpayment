-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "LedgerEntryType" AS ENUM ('CREDIT', 'DEBIT', 'ADJUSTMENT', 'REFUND');

-- CreateEnum
CREATE TYPE "BillingType" AS ENUM ('PREPAID', 'POSTPAID');

-- CreateEnum
CREATE TYPE "NfcCardType" AS ENUM ('CUSTOMER', 'EMPLOYEE');

-- CreateEnum
CREATE TYPE "NfcCardStatus" AS ENUM ('ACTIVE', 'BLOCKED', 'LOST', 'EXPIRED');

-- CreateEnum
CREATE TYPE "NfcDeviceType" AS ENUM ('PAYMENT_COUNTER', 'ATTENDANCE');

-- CreateEnum
CREATE TYPE "NfcDeviceStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "NfcScanPurpose" AS ENUM ('PAYMENT', 'ATTENDANCE');

-- CreateEnum
CREATE TYPE "NfcScanResult" AS ENUM ('SUCCESS', 'REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Role" ADD VALUE 'CASHIER';
ALTER TYPE "Role" ADD VALUE 'EMPLOYEE';

-- AlterTable
ALTER TABLE "Meter" ADD COLUMN     "billingType" "BillingType" NOT NULL DEFAULT 'POSTPAID';

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "idempotencyKey" TEXT,
ADD COLUMN     "meterAccountId" INTEGER,
ALTER COLUMN "billId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "AttendanceSession" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "deviceId" INTEGER NOT NULL,
    "workDate" DATE NOT NULL,
    "checkInAt" TIMESTAMP(3) NOT NULL,
    "checkOutAt" TIMESTAMP(3),
    "status" "AttendanceStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "AttendanceSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeterAccount" (
    "id" SERIAL NOT NULL,
    "meterId" INTEGER NOT NULL,
    "balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "MeterAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountLedger" (
    "id" SERIAL NOT NULL,
    "accountId" INTEGER NOT NULL,
    "entryType" "LedgerEntryType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "balanceAfter" DECIMAL(12,2) NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "paymentId" INTEGER,
    "readingId" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccountLedger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NfcCard" (
    "id" SERIAL NOT NULL,
    "cardIdentifier" TEXT NOT NULL,
    "cardType" "NfcCardType" NOT NULL,
    "status" "NfcCardStatus" NOT NULL DEFAULT 'ACTIVE',
    "userId" INTEGER NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "blockedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "NfcCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NfcDevice" (
    "id" SERIAL NOT NULL,
    "deviceCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "deviceType" "NfcDeviceType" NOT NULL,
    "location" TEXT,
    "status" "NfcDeviceStatus" NOT NULL DEFAULT 'ACTIVE',
    "publicKey" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "NfcDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NfcScanLog" (
    "id" SERIAL NOT NULL,
    "requestId" TEXT NOT NULL,
    "purpose" "NfcScanPurpose" NOT NULL,
    "result" "NfcScanResult" NOT NULL,
    "errorCode" TEXT,
    "scannedAt" TIMESTAMP(3) NOT NULL,
    "deviceId" INTEGER NOT NULL,
    "cardId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "NfcScanLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AttendanceSession_userId_workDate_idx" ON "AttendanceSession"("userId", "workDate");

-- CreateIndex
CREATE INDEX "AttendanceSession_deviceId_idx" ON "AttendanceSession"("deviceId");

-- CreateIndex
CREATE INDEX "AttendanceSession_status_idx" ON "AttendanceSession"("status");

-- CreateIndex
CREATE INDEX "AttendanceSession_deletedAt_idx" ON "AttendanceSession"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "MeterAccount_meterId_key" ON "MeterAccount"("meterId");

-- CreateIndex
CREATE INDEX "MeterAccount_deletedAt_idx" ON "MeterAccount"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AccountLedger_idempotencyKey_key" ON "AccountLedger"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "AccountLedger_paymentId_key" ON "AccountLedger"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "AccountLedger_readingId_key" ON "AccountLedger"("readingId");

-- CreateIndex
CREATE INDEX "AccountLedger_accountId_createdAt_idx" ON "AccountLedger"("accountId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "NfcCard_cardIdentifier_key" ON "NfcCard"("cardIdentifier");

-- CreateIndex
CREATE INDEX "NfcCard_userId_idx" ON "NfcCard"("userId");

-- CreateIndex
CREATE INDEX "NfcCard_status_idx" ON "NfcCard"("status");

-- CreateIndex
CREATE INDEX "NfcCard_deletedAt_idx" ON "NfcCard"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "NfcDevice_deviceCode_key" ON "NfcDevice"("deviceCode");

-- CreateIndex
CREATE INDEX "NfcDevice_status_idx" ON "NfcDevice"("status");

-- CreateIndex
CREATE INDEX "NfcDevice_deviceType_idx" ON "NfcDevice"("deviceType");

-- CreateIndex
CREATE INDEX "NfcDevice_deletedAt_idx" ON "NfcDevice"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "NfcScanLog_requestId_key" ON "NfcScanLog"("requestId");

-- CreateIndex
CREATE INDEX "NfcScanLog_deviceId_idx" ON "NfcScanLog"("deviceId");

-- CreateIndex
CREATE INDEX "NfcScanLog_cardId_idx" ON "NfcScanLog"("cardId");

-- CreateIndex
CREATE INDEX "NfcScanLog_scannedAt_idx" ON "NfcScanLog"("scannedAt");

-- CreateIndex
CREATE INDEX "NfcScanLog_deletedAt_idx" ON "NfcScanLog"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Payment_meterAccountId_idx" ON "Payment"("meterAccountId");

-- AddForeignKey
ALTER TABLE "AttendanceSession" ADD CONSTRAINT "AttendanceSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceSession" ADD CONSTRAINT "AttendanceSession_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "NfcDevice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeterAccount" ADD CONSTRAINT "MeterAccount_meterId_fkey" FOREIGN KEY ("meterId") REFERENCES "Meter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountLedger" ADD CONSTRAINT "AccountLedger_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "MeterAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountLedger" ADD CONSTRAINT "AccountLedger_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountLedger" ADD CONSTRAINT "AccountLedger_readingId_fkey" FOREIGN KEY ("readingId") REFERENCES "MeterReading"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcCard" ADD CONSTRAINT "NfcCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcScanLog" ADD CONSTRAINT "NfcScanLog_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "NfcDevice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcScanLog" ADD CONSTRAINT "NfcScanLog_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "NfcCard"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_meterAccountId_fkey" FOREIGN KEY ("meterAccountId") REFERENCES "MeterAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
