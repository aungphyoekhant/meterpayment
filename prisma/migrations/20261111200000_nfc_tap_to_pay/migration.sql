-- CreateEnum
CREATE TYPE "NfcPaymentServiceType" AS ENUM ('COURSE', 'METER_PAYMENT');

-- CreateEnum
CREATE TYPE "NfcPaymentStatus" AS ENUM ('SUCCESS', 'FAILED');

-- AlterEnum
ALTER TYPE "CardLedgerEntryType" ADD VALUE 'DEBIT';

-- AlterTable
ALTER TABLE "CardWalletLedger" ADD COLUMN     "referenceId" TEXT,
ADD COLUMN     "serviceType" "NfcPaymentServiceType",
ADD COLUMN     "transactionId" INTEGER,
ALTER COLUMN "topUpRequestId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "NfcPaymentTransaction" (
    "id" SERIAL NOT NULL,
    "requestId" TEXT NOT NULL,
    "status" "NfcPaymentStatus" NOT NULL,
    "failureCode" TEXT,
    "serviceType" "NfcPaymentServiceType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "referenceId" TEXT NOT NULL,
    "balanceAfter" DECIMAL(12,2),
    "cardId" INTEGER NOT NULL,
    "walletId" INTEGER NOT NULL,
    "deviceId" INTEGER,
    "enrollmentId" INTEGER,
    "paymentId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NfcPaymentTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NfcPaymentTransaction_requestId_key" ON "NfcPaymentTransaction"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "NfcPaymentTransaction_paymentId_key" ON "NfcPaymentTransaction"("paymentId");

-- CreateIndex
CREATE INDEX "NfcPaymentTransaction_cardId_createdAt_idx" ON "NfcPaymentTransaction"("cardId", "createdAt");

-- CreateIndex
CREATE INDEX "NfcPaymentTransaction_status_createdAt_idx" ON "NfcPaymentTransaction"("status", "createdAt");

-- CreateIndex
CREATE INDEX "NfcPaymentTransaction_serviceType_createdAt_idx" ON "NfcPaymentTransaction"("serviceType", "createdAt");

-- CreateIndex
CREATE INDEX "NfcPaymentTransaction_referenceId_idx" ON "NfcPaymentTransaction"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "CardWalletLedger_transactionId_key" ON "CardWalletLedger"("transactionId");

-- CreateIndex
CREATE INDEX "CardWalletLedger_serviceType_referenceId_idx" ON "CardWalletLedger"("serviceType", "referenceId");

-- CreateIndex
CREATE INDEX "CourseAttendance_deviceId_idx" ON "CourseAttendance"("deviceId");

-- AddForeignKey
ALTER TABLE "CardWalletLedger" ADD CONSTRAINT "CardWalletLedger_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "NfcPaymentTransaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcPaymentTransaction" ADD CONSTRAINT "NfcPaymentTransaction_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "NfcCard"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcPaymentTransaction" ADD CONSTRAINT "NfcPaymentTransaction_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "CardWallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcPaymentTransaction" ADD CONSTRAINT "NfcPaymentTransaction_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "NfcDevice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcPaymentTransaction" ADD CONSTRAINT "NfcPaymentTransaction_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "CourseEnrollment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcPaymentTransaction" ADD CONSTRAINT "NfcPaymentTransaction_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

