import { ApiProperty } from '@nestjs/swagger';
import { PaymentMethod } from 'generated/prisma/enums';

export class PaymentAccountDataDto {
  @ApiProperty({
    description: 'Payment account ID',
    type: 'integer',
    example: 2,
  })
  id!: number;

  @ApiProperty({
    description: 'Payment channel this account receives funds for',
    type: 'string',
    enum: PaymentMethod,
    example: PaymentMethod.KPAY,
  })
  paymentMethod!: PaymentMethod;

  @ApiProperty({
    description: 'Registered account holder name',
    type: 'string',
    example: 'Mandalay Water Co.',
  })
  accountName!: string;

  @ApiProperty({
    description: 'Account number members pay to',
    type: 'string',
    example: '09987654321',
  })
  accountNumber!: string;

  @ApiProperty({
    description: 'Storage key of the uploaded QR image',
    type: 'string',
    example: 'customers/9f2a8d3e-5b6c-4d11-8e3f-7a9b0c1d2e3f.png',
  })
  qrImageKey!: string;

  @ApiProperty({
    description: 'Whether the account accepts new payments',
    type: 'boolean',
    example: true,
  })
  isActive!: boolean;

  @ApiProperty({
    description: 'ISO-8601 timestamp of when the account was created',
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
