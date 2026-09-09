import { Type } from 'class-transformer';
import { IsInt, IsEnum, IsString } from 'class-validator';
import { PaymentMethod } from 'generated/prisma/enums';

export class CreatePaymentDto {
  @Type(() => Number)
  @IsInt()
  billId!: number;

  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @IsString()
  receiptNumber!: string;
}