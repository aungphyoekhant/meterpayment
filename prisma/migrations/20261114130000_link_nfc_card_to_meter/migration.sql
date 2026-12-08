ALTER TABLE "NfcCard" ADD COLUMN "meterId" INTEGER;

CREATE INDEX "NfcCard_meterId_idx" ON "NfcCard"("meterId");

ALTER TABLE "NfcCard" ADD CONSTRAINT "NfcCard_meterId_fkey"
  FOREIGN KEY ("meterId") REFERENCES "Meter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
