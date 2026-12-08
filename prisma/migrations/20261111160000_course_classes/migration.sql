CREATE TABLE "CourseSchedule" (
    "id" SERIAL NOT NULL,
    "courseId" INTEGER NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Yangon',
    "graceMinutes" INTEGER NOT NULL DEFAULT 15,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "CourseSchedule_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "CourseQrCode" ADD COLUMN "scheduleId" INTEGER;
ALTER TABLE "CourseQrCode" ADD COLUMN "expiresAt" TIMESTAMP(3);
ALTER TABLE "CourseAttendance" ADD COLUMN "scheduleId" INTEGER;
ALTER TABLE "CourseAttendance" ADD COLUMN "attendanceDate" DATE;
CREATE TYPE "CourseAttendanceStatus" AS ENUM ('PRESENT', 'LATE', 'EXCUSED', 'ABSENT');
CREATE TYPE "CourseAttendanceMethod" AS ENUM ('QR', 'NFC');
ALTER TABLE "CourseAttendance" ADD COLUMN "status" "CourseAttendanceStatus" NOT NULL DEFAULT 'PRESENT';
ALTER TABLE "CourseAttendance" ADD COLUMN "method" "CourseAttendanceMethod" NOT NULL DEFAULT 'QR';
ALTER TABLE "CourseAttendance" ADD COLUMN "deviceId" INTEGER;
DROP INDEX IF EXISTS "CourseAttendance_courseId_userId_key";
CREATE UNIQUE INDEX "CourseAttendance_scheduleId_userId_attendanceDate_key" ON "CourseAttendance"("scheduleId", "userId", "attendanceDate");
CREATE INDEX "CourseSchedule_courseId_dayOfWeek_idx" ON "CourseSchedule"("courseId", "dayOfWeek");
CREATE INDEX "CourseSchedule_deletedAt_idx" ON "CourseSchedule"("deletedAt");
CREATE INDEX "CourseQrCode_scheduleId_status_idx" ON "CourseQrCode"("scheduleId", "status");

ALTER TABLE "CourseSchedule" ADD CONSTRAINT "CourseSchedule_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CourseQrCode" ADD CONSTRAINT "CourseQrCode_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "CourseSchedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CourseAttendance" ADD CONSTRAINT "CourseAttendance_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "CourseSchedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CourseAttendance" ADD CONSTRAINT "CourseAttendance_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "NfcDevice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
