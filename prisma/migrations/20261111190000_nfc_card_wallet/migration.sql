CREATE TYPE "CardTopUpStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "CardLedgerEntryType" AS ENUM ('CREDIT');

CREATE TABLE "CardWallet" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "cardId" INTEGER NOT NULL,
  "balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CardWallet_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CardWallet_cardId_key" ON "CardWallet"("cardId");
CREATE INDEX "CardWallet_userId_idx" ON "CardWallet"("userId");

CREATE TABLE "CardTopUpRequest" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "cardId" INTEGER NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "paymentMethod" "PaymentMethod" NOT NULL,
  "receiptImage" TEXT NOT NULL,
  "receiptNumber" TEXT NOT NULL,
  "status" "CardTopUpStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedAt" TIMESTAMP(3),
  "rejectionReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CardTopUpRequest_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CardTopUpRequest_receiptNumber_key" ON "CardTopUpRequest"("receiptNumber");
CREATE INDEX "CardTopUpRequest_userId_status_idx" ON "CardTopUpRequest"("userId", "status");
CREATE INDEX "CardTopUpRequest_cardId_status_idx" ON "CardTopUpRequest"("cardId", "status");
CREATE INDEX "CardTopUpRequest_status_createdAt_idx" ON "CardTopUpRequest"("status", "createdAt");

CREATE TABLE "CardWalletLedger" (
  "id" SERIAL NOT NULL,
  "walletId" INTEGER NOT NULL,
  "topUpRequestId" INTEGER NOT NULL,
  "entryType" "CardLedgerEntryType" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "balanceAfter" DECIMAL(12,2) NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CardWalletLedger_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CardWalletLedger_topUpRequestId_key" ON "CardWalletLedger"("topUpRequestId");
CREATE INDEX "CardWalletLedger_walletId_createdAt_idx" ON "CardWalletLedger"("walletId", "createdAt");

ALTER TABLE "CardWallet" ADD CONSTRAINT "CardWallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CardWallet" ADD CONSTRAINT "CardWallet_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "NfcCard"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CardTopUpRequest" ADD CONSTRAINT "CardTopUpRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CardTopUpRequest" ADD CONSTRAINT "CardTopUpRequest_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "NfcCard"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CardWalletLedger" ADD CONSTRAINT "CardWalletLedger_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "CardWallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CardWalletLedger" ADD CONSTRAINT "CardWalletLedger_topUpRequestId_fkey" FOREIGN KEY ("topUpRequestId") REFERENCES "CardTopUpRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
