ALTER TABLE "Bill" ADD COLUMN "billingPeriod" VARCHAR(7);

CREATE UNIQUE INDEX "Bill_meterId_billingPeriod_key" ON "Bill"("meterId", "billingPeriod");
