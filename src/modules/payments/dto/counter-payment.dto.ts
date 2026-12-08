import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
} from 'class-validator';
import { PaymentMethod, PaymentStatus } from 'generated/prisma/enums';

export class ConfirmCounterPaymentDto {
  @ApiProperty({
    description: 'ID of the meter being paid for',
    type: 'integer',
    example: 10,
  })
  @IsInt()
  meterId!: number;

  @ApiProperty({
    description:
      'Client-generated UUID; a retry with the same key never charges twice',
    example: '3f2c9a3e-4b7d-4c11-9f2a-8d3e5b6c7a80',
  })
  @IsUUID()
  idempotencyKey!: string;

  @ApiPropertyOptional({
    description: 'Postpaid only: the bill to settle in full',
    type: 'integer',
    example: 12,
  })
  @IsOptional()
  @IsInt()
  billId?: number;

  @ApiPropertyOptional({
    description:
      'Prepaid: recharge amount. Postpaid: optional check against the full bill amount.',
    type: 'number',
    example: 10000,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount?: number;
}

export class CounterPaymentResponseDto {
  @ApiProperty({ description: 'ID of the recorded payment', example: 42 })
  id!: number;

  @ApiProperty({
    description: 'Server-generated receipt number',
    example: 'RCPT-3f2c9a3e-4b7d-4c11-9f2a-8d3e5b6c7a80',
  })
  receiptNumber!: string;

  @ApiProperty({ description: 'Amount collected', example: '10000.00' })
  amount!: string;

  @ApiProperty({
    description: 'Counter payments are cash, confirmed by the cashier',
    enum: PaymentMethod,
    example: PaymentMethod.CASH,
  })
  paymentMethod!: PaymentMethod;

  @ApiProperty({
    description: 'Counter payments are approved immediately',
    enum: PaymentStatus,
    example: PaymentStatus.APPROVED,
  })
  status!: PaymentStatus;

  @ApiProperty({
    description: 'When the cash was collected',
    example: '2026-11-10T08:30:00.000Z',
    nullable: true,
  })
  paidAt!: Date | null;

  @ApiProperty({
    description: 'Settled bill, for postpaid payments',
    example: 12,
    nullable: true,
  })
  billId!: number | null;

  @ApiProperty({
    description: 'Credited account, for prepaid recharges',
    example: 3,
    nullable: true,
  })
  meterAccountId!: number | null;

  @ApiProperty({
    description: 'New prepaid balance after the recharge',
    example: '15000.00',
    nullable: true,
  })
  balance!: string | null;
}
