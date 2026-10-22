import { ApiProperty } from '@nestjs/swagger';
import { BillStatus } from 'generated/prisma/enums';

export class CreateBillDataDto {
  @ApiProperty({
    description: 'Bill ID',
    type: 'number',
    example: 1,
  })
  id!: number;

  @ApiProperty({
    description: 'ID of the meter the bill is issued for',
    type: 'number',
    example: 10,
  })
  meterId!: number;

  @ApiProperty({
    description: 'ID of the reading this bill is calculated from',
    type: 'number',
    example: 45,
  })
  readingId!: number;

  @ApiProperty({
    description: 'Price charged per unit of consumption',
    type: 'number',
    example: 1.5,
  })
  unitPrice!: number;

  @ApiProperty({
    description: 'Total amount payable for this bill',
    type: 'number',
    example: 150.75,
  })
  amount!: number;

  @ApiProperty({
    description: 'Total amount payable for this bill',
    type: 'number',
    example: 150.75,
  })
  totalAmount!: number;

  @ApiProperty({
    description: 'Date the bill must be paid by',
    type: 'string',
    format: 'date-time',
    example: '2026-09-30T00:00:00.000Z',
  })
  dueDate!: Date;

  @ApiProperty({
    description: 'Current payment status of the bill',
    type: 'string',
    enum: BillStatus,
    example: BillStatus.UNPAID,
  })
  status!: BillStatus;

  @ApiProperty({
    description: 'ISO-8601 timestamp of when the bill was created',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T08:08:52.831Z',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of the last update',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T08:08:52.831Z',
  })
  updatedAt!: Date;
}

export class CreateBillResponseDto {
  @ApiProperty({
    description: 'Result message of the create operation',
    type: 'string',
    required: false,
    example: 'Bill created successfully',
  })
  message?: string;

  @ApiProperty({
    description: 'Data payload wrapper for the created bill',
    type: () => CreateBillDataDto,
    example: {
      id: 1,
      meterId: 10,
      readingId: 45,
      unitPrice: 1.5,
      amount: 150.75,
      totalAmount: 150.75,
      dueDate: '2026-09-30T00:00:00.000Z',
      status: BillStatus.UNPAID,
      createdAt: '2026-09-08T08:08:52.831Z',
      updatedAt: '2026-09-08T08:08:52.831Z',
    },
  })
  data!: CreateBillDataDto;
}
