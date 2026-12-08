CREATE TYPE "CourseStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "CourseEnrollmentStatus" AS ENUM ('PENDING_PAYMENT', 'ACTIVE', 'REJECTED');

CREATE TABLE "Course" (
  "id" SERIAL NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "fee" DECIMAL(12,2) NOT NULL,
  "status" "CourseStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Course_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CourseEnrollment" (
  "id" SERIAL NOT NULL,
  "courseId" INTEGER NOT NULL,
  "userId" INTEGER NOT NULL,
  "status" "CourseEnrollmentStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
  "paymentRef" TEXT,
  "enrolledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "CourseEnrollment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CourseEnrollment_courseId_userId_key" ON "CourseEnrollment"("courseId", "userId");
CREATE INDEX "Course_status_idx" ON "Course"("status");
CREATE INDEX "Course_deletedAt_idx" ON "Course"("deletedAt");
CREATE INDEX "CourseEnrollment_userId_idx" ON "CourseEnrollment"("userId");
CREATE INDEX "CourseEnrollment_status_idx" ON "CourseEnrollment"("status");
CREATE INDEX "CourseEnrollment_deletedAt_idx" ON "CourseEnrollment"("deletedAt");
ALTER TABLE "CourseEnrollment" ADD CONSTRAINT "CourseEnrollment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CourseEnrollment" ADD CONSTRAINT "CourseEnrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
