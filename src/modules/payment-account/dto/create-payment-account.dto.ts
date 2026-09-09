import { PaymentMethod } from 'generated/prisma/enums';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';

export class CreatePaymentAccountDto {
  @IsEnum(PaymentMethod, { message: 'Invalid payment method' })
  @IsNotEmpty()
  paymentMethod!: PaymentMethod;

  @IsString()
  @IsNotEmpty()
  accountName!: string;

  @IsString()
  @IsNotEmpty()
  accountNumber!: string;

}