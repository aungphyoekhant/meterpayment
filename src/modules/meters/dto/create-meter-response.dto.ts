import { ApiProperty } from '@nestjs/swagger';

export class CreateMeterDataDto {
  @ApiProperty({ example: 4 })
  id!: number;

  @ApiProperty({ example: '2014' })
  meterNumber!: string;

  @ApiProperty({ example: 'Joe' })
  memberName!: string;

  @ApiProperty({ example: '09765336447' })
  phone!: string;

  @ApiProperty({ example: 'Mandalay', required: false, nullable: true })
  address?: string | null;

  @ApiProperty({ example: 'ACTIVE' })
  status!: string;

  @ApiProperty({ example: 'MEMBER' })
  role!: string;

  @ApiProperty({ example: 1, required: false, nullable: true })
  userId?: number | null;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T06:33:32.152Z',
  })
  createdAt!: Date;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T06:33:32.152Z',
  })
  updatedAt!: Date;
}