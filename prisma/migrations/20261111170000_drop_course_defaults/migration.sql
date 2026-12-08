-- These defaults are removed after the course date columns are created.
ALTER TABLE "Course" ALTER COLUMN "startDate" DROP DEFAULT,
ALTER COLUMN "endDate" DROP DEFAULT;

ALTER TABLE "CourseQrCode" ALTER COLUMN "publicId" DROP DEFAULT;
