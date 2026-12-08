import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PaymentMethod } from 'generated/prisma/enums';

export class CreateMeterWalletTopUpDto {
  @ApiProperty({ example: 10000 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(9999999999.99)
  amount!: number;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.KPAY })
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @ApiProperty({ example: 'KPAY-20261111-001' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  receiptNumber!: string;
}

export class CreateCardTopUpDto extends CreateMeterWalletTopUpDto {
  @ApiProperty({ example: 'CARD-000123' })
  @IsString()
  @IsNotEmpty()
  cardIdentifier!: string;
}

export class RejectCardTopUpDto {
  @ApiPropertyOptional({ example: 'Receipt amount does not match the request.' })
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
