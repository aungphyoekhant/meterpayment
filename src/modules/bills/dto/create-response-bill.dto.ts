import { ApiProperty } from '@nestjs/swagger';

export class CreateBillDataDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 10 })
  meterId!: number;

  @ApiProperty({ example: 45 })
  readingId!: number;

  @ApiProperty({ example: 1.5 })
  unitPrice!: number;

  @ApiProperty({ example: 150.75 })
  amount!: number; 

  @ApiProperty({ example: 150.75 })
  totalAmount!: number;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    example: '2026-09-30T00:00:00.000Z',
  })
  dueDate!: Date;

  @ApiProperty({ example: 'PENDING' })
  status!: string;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T08:08:52.831Z',
  })
  createdAt!: Date;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T08:08:52.831Z',
  })
  updatedAt!: Date;
}

export class CreateBillResponseDto {
  @ApiProperty({ example: 'Bill created successfully', required: false })
  message?: string;

  @ApiProperty({
    description: 'Data payload wrapper for the created bill',
    type: () => CreateBillDataDto,
  })
  data!: CreateBillDataDto;
}