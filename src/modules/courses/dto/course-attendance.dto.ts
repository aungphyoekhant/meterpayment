import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { CourseAttendanceMethod, CourseAttendanceStatus } from 'generated/prisma/enums';

export class CourseQrResponseDto {
  @ApiProperty({ format: 'uuid' })
  publicId!: string;

  @ApiProperty()
  courseId!: number;

  @ApiProperty({ nullable: true })
  scheduleId!: number | null;

  @ApiProperty({ description: 'JSON payload encoded in the printed QR code' })
  payload!: string;

  @ApiProperty({ description: 'Printable QR code data URL' })
  dataUrl!: string;

  @ApiProperty({ format: 'date-time', nullable: true })
  expiresAt!: Date | null;
}

export class CourseAttendanceScanDto {
  @ApiProperty({ description: 'JSON payload read from the course QR code' })
  @IsString()
  @IsNotEmpty()
  qrData!: string;
}

export class CourseAttendanceResponseDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  courseId!: number;

  @ApiProperty({ nullable: true })
  scheduleId!: number | null;

  @ApiProperty()
  userId!: number;

  @ApiProperty()
  employeeName!: string;

  @ApiProperty({ format: 'date-time' })
  attendedAt!: Date;

  @ApiProperty({ enum: CourseAttendanceStatus })
  status!: CourseAttendanceStatus;

  @ApiProperty({ enum: CourseAttendanceMethod })
  method!: CourseAttendanceMethod;
}
