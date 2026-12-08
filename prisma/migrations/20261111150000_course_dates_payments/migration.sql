ALTER TABLE "Course" ADD COLUMN "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Course" ADD COLUMN "endDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE "CoursePayment" (
  "id" SERIAL NOT NULL,
  "enrollmentId" INTEGER NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "paymentMethod" "PaymentMethod" NOT NULL,
  "receiptNumber" TEXT NOT NULL,
  "transactionImage" TEXT,
  "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CoursePayment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CoursePayment_receiptNumber_key" ON "CoursePayment"("receiptNumber");
CREATE INDEX "CoursePayment_enrollmentId_idx" ON "CoursePayment"("enrollmentId");
CREATE INDEX "CoursePayment_status_idx" ON "CoursePayment"("status");
ALTER TABLE "CoursePayment" ADD CONSTRAINT "CoursePayment_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "CourseEnrollment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
