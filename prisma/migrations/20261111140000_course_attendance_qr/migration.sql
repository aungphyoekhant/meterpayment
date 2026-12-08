CREATE TYPE "CourseQrStatus" AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TABLE "CourseQrCode" (
  "id" SERIAL NOT NULL,
  "publicId" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "courseId" INTEGER NOT NULL,
  "status" "CourseQrStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "CourseQrCode_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CourseAttendance" (
  "id" SERIAL NOT NULL,
  "courseId" INTEGER NOT NULL,
  "userId" INTEGER NOT NULL,
  "qrCodeId" INTEGER NOT NULL,
  "attendedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CourseAttendance_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CourseQrCode_publicId_key" ON "CourseQrCode"("publicId");
CREATE INDEX "CourseQrCode_courseId_status_idx" ON "CourseQrCode"("courseId", "status");
CREATE INDEX "CourseQrCode_deletedAt_idx" ON "CourseQrCode"("deletedAt");
CREATE UNIQUE INDEX "CourseAttendance_courseId_userId_key" ON "CourseAttendance"("courseId", "userId");
CREATE INDEX "CourseAttendance_courseId_attendedAt_idx" ON "CourseAttendance"("courseId", "attendedAt");
CREATE INDEX "CourseAttendance_userId_idx" ON "CourseAttendance"("userId");

ALTER TABLE "CourseQrCode" ADD CONSTRAINT "CourseQrCode_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CourseAttendance" ADD CONSTRAINT "CourseAttendance_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CourseAttendance" ADD CONSTRAINT "CourseAttendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CourseAttendance" ADD CONSTRAINT "CourseAttendance_qrCodeId_fkey" FOREIGN KEY ("qrCodeId") REFERENCES "CourseQrCode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
