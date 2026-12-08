import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsString, IsUUID } from 'class-validator';
import { PaymentMethod } from 'generated/prisma/enums';

export class CreatePaymentDto {
  @ApiProperty({
    description: 'Client-generated UUID used to safely retry the submission',
    example: '7a6f0e6c-7d24-4e1c-b8fd-8e7d5e1a1f01',
  })
  @IsUUID()
  idempotencyKey!: string;

  @ApiProperty({
    description: 'ID of the bill this payment settles',
    type: 'integer',
    example: 12,
  })
  @Type(() => Number)
  @IsInt()
  billId!: number;

  @ApiProperty({
    description: 'Channel the payment was made through',
    type: 'string',
    enum: PaymentMethod,
    example: PaymentMethod.KPAY,
  })
  @IsEnum(PaymentMethod, { message: 'Invalid payment method' })
  paymentMethod!: PaymentMethod;

  @ApiProperty({
    description: 'Receipt number issued for the payment',
    type: 'string',
    example: 'RCP-20260908-0001',
  })
  @IsString()
  receiptNumber!: string;
}
