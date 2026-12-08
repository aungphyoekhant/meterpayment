import { ApiProperty } from '@nestjs/swagger';
import { AttendanceStatus } from 'generated/prisma/enums';

export class AttendanceEmployeeDto {
  @ApiProperty({ description: 'ID of the employee', example: 5 })
  id!: number;

  @ApiProperty({
    description: 'Display name of the employee',
    example: 'Ma Ma',
  })
  displayName!: string;
}

export class AttendanceScanResponseDto {
  @ApiProperty({
    description: 'What this tap did',
    enum: ['CHECK_IN', 'CHECK_OUT'],
    example: 'CHECK_IN',
  })
  action!: 'CHECK_IN' | 'CHECK_OUT';

  @ApiProperty({ description: 'ID of the attendance session', example: 1 })
  sessionId!: number;

  @ApiProperty({
    description: 'The employee the card belongs to',
    type: AttendanceEmployeeDto,
  })
  employee!: AttendanceEmployeeDto;

  @ApiProperty({
    description: 'Business date of the session in Asia/Yangon',
    example: '2026-11-10',
  })
  workDate!: string;

  @ApiProperty({
    description: 'When the session opened',
    example: '2026-11-10T02:30:00.000Z',
  })
  checkInAt!: Date;

  @ApiProperty({
    description: 'When the session closed, null while open',
    example: '2026-11-10T11:30:00.000Z',
    nullable: true,
  })
  checkOutAt!: Date | null;
}

export class AttendanceSessionResponseDto {
  @ApiProperty({ description: 'ID of the attendance session', example: 1 })
  id!: number;

  @ApiProperty({ description: 'ID of the employee', example: 5 })
  userId!: number;

  @ApiProperty({ description: 'Name of the employee', example: 'Ma Ma' })
  employeeName!: string;

  @ApiProperty({ description: 'ID of the reader device', example: 2 })
  deviceId!: number;

  @ApiProperty({ description: 'Code of the reader device', example: 'GATE-01' })
  deviceCode!: string;

  @ApiProperty({
    description: 'Business date in Asia/Yangon',
    example: '2026-11-10',
  })
  workDate!: string;

  @ApiProperty({
    description: 'When the employee checked in',
    example: '2026-11-10T02:30:00.000Z',
  })
  checkInAt!: Date;

  @ApiProperty({
    description: 'When the employee checked out, null while open',
    example: null,
    nullable: true,
  })
  checkOutAt!: Date | null;

  @ApiProperty({
    description: 'Whether the session is still open',
    enum: AttendanceStatus,
    example: AttendanceStatus.OPEN,
  })
  status!: AttendanceStatus;
}

export class AttendanceReportEmployeeDto {
  @ApiProperty({ description: 'ID of the employee', example: 5 })
  userId!: number;

  @ApiProperty({ description: 'Name of the employee', example: 'Ma Ma' })
  employeeName!: string;

  @ApiProperty({ description: 'Sessions in the range', example: 20 })
  totalSessions!: number;

  @ApiProperty({ description: 'Sessions with a check-out', example: 19 })
  closedSessions!: number;

  @ApiProperty({ description: 'Sessions still open', example: 1 })
  openSessions!: number;

  @ApiProperty({
    description:
      'Minutes between check-in and check-out across closed sessions',
    example: 9120,
  })
  totalMinutes!: number;
}

export class AttendanceReportResponseDto {
  @ApiProperty({
    description: 'First business date in the range',
    example: '2026-11-01',
  })
  from!: string;

  @ApiProperty({
    description: 'Last business date in the range',
    example: '2026-11-30',
  })
  to!: string;

  @ApiProperty({ description: 'Sessions across all employees', example: 40 })
  totalSessions!: number;

  @ApiProperty({
    description: 'Per-employee totals, ordered by name',
    type: [AttendanceReportEmployeeDto],
  })
  employees!: AttendanceReportEmployeeDto[];
}
