CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE "NfcCard" ADD COLUMN "publicId" TEXT;

UPDATE "NfcCard"
SET "publicId" = gen_random_uuid()::text
WHERE "publicId" IS NULL;

ALTER TABLE "NfcCard" ALTER COLUMN "publicId" SET NOT NULL;
ALTER TABLE "NfcCard" ALTER COLUMN "publicId" SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX "NfcCard_publicId_key" ON "NfcCard"("publicId");
