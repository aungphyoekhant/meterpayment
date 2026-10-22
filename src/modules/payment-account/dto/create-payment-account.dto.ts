import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { PaymentMethod } from 'generated/prisma/enums';

export class CreatePaymentAccountDto {
  @ApiProperty({
    description: 'Payment channel this account receives funds for',
    type: 'string',
    enum: PaymentMethod,
    example: PaymentMethod.KPAY,
  })
  @IsEnum(PaymentMethod, { message: 'Invalid payment method' })
  @IsNotEmpty()
  paymentMethod!: PaymentMethod;

  @ApiProperty({
    description: 'Registered account holder name',
    type: 'string',
    example: 'Mandalay Water Co.',
  })
  @IsString()
  @IsNotEmpty()
  accountName!: string;

  @ApiProperty({
    description: 'Account number members pay to',
    type: 'string',
    example: '09987654321',
  })
  @IsString()
  @IsNotEmpty()
  accountNumber!: string;
}
