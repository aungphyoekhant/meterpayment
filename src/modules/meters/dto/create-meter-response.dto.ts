import { ApiProperty } from '@nestjs/swagger';
import { MeterStatus, Role } from 'generated/prisma/enums';

export class CreateMeterDataDto {
  @ApiProperty({
    description: 'Meter ID',
    type: 'integer',
    example: 4,
  })
  id!: number;

  @ApiProperty({
    description: 'Unique meter number printed on the device',
    type: 'string',
    example: '2014',
  })
  meterNumber!: string;

  @ApiProperty({
    description: 'Full name of the person using the meter',
    type: 'string',
    example: 'Joe',
  })
  memberName!: string;

  @ApiProperty({
    description: 'Contact phone number of the meter holder',
    type: 'string',
    required: false,
    nullable: true,
    example: '09765336447',
  })
  phone!: string | null;

  @ApiProperty({
    description: 'Installation address of the meter',
    type: 'string',
    required: false,
    nullable: true,
    example: 'Mandalay',
  })
  address?: string | null;

  @ApiProperty({
    description: 'Operational status of the meter',
    type: 'string',
    enum: MeterStatus,
    example: MeterStatus.ACTIVE,
  })
  status!: MeterStatus;

  @ApiProperty({
    description: 'Role of the meter holder',
    type: 'string',
    enum: Role,
    example: Role.MEMBER,
  })
  role!: Role;

  @ApiProperty({
    description: 'ID of the owner this meter belongs to',
    type: 'integer',
    required: false,
    nullable: true,
    example: 1,
  })
  userId?: number | null;

  @ApiProperty({
    description: 'ISO-8601 timestamp of when the meter was created',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T06:33:32.152Z',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of the last update',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T06:33:32.152Z',
  })
  updatedAt!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of soft deletion, if deleted',
    type: 'string',
    format: 'date-time',
    required: false,
    nullable: true,
    example: null,
  })
  deletedAt!: Date | null;
}
