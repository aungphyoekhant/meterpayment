import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { AttendanceStatus } from 'generated/prisma/enums';

export class UpdateAttendanceDto {
  @ApiProperty({ enum: AttendanceStatus, description: 'Correct the session state' })
  @IsEnum(AttendanceStatus)
  status!: AttendanceStatus;
}
