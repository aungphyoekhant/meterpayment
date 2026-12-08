import { ApiProperty } from '@nestjs/swagger';
import { PaymentMethod, PaymentStatus } from 'generated/prisma/enums';

export class PaymentDataDto {
  @ApiProperty({
    description: 'Payment ID',
    type: 'integer',
    example: 7,
  })
  id!: number;

  @ApiProperty({
    description: 'ID of the bill this payment settles',
    type: 'integer',
    example: 12,
  })
  billId!: number;

  @ApiProperty({
    description:
      'Amount paid, serialised as a decimal string to avoid float rounding',
    type: 'string',
    example: '150.75',
  })
  amount!: string;

  @ApiProperty({
    description: 'Channel the payment was made through',
    type: 'string',
    enum: PaymentMethod,
    example: PaymentMethod.KPAY,
  })
  paymentMethod!: PaymentMethod;

  @ApiProperty({
    description: 'Receipt number issued for the payment',
    type: 'string',
    example: 'RCP-20260908-0001',
  })
  receiptNumber!: string;

  @ApiProperty({
    description: 'Storage key of the uploaded transaction screenshot',
    type: 'string',
    required: false,
    nullable: true,
    example: 'payments/2f1c9a3e-4b7d-4c11-9f2a-8d3e5b6c7a80.png',
  })
  transactionImage!: string | null;

  @ApiProperty({
    description: 'Approval status of the payment',
    type: 'string',
    enum: PaymentStatus,
    example: PaymentStatus.PENDING,
  })
  status!: PaymentStatus;

  @ApiProperty({
    description: 'ISO-8601 timestamp of when the payment was approved',
    type: 'string',
    format: 'date-time',
    required: false,
    nullable: true,
    example: '2026-09-08T08:08:52.831Z',
  })
  paidAt!: Date | null;

  @ApiProperty({
    description: 'ISO-8601 timestamp of when the payment was recorded',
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
