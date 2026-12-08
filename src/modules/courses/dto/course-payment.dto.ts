import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PaymentMethod } from 'generated/prisma/enums';

export class CreateCoursePaymentDto {
  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @ApiProperty({ example: 'COURSE-RCP-001', required: false })
  @IsOptional()
  @IsString()
  receiptNumber!: string;
}
