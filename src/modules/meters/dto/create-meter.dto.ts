import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, ValidateIf } from 'class-validator';
import { BillingType } from 'generated/prisma/enums';

export class CreateMeterDto {
  @ApiProperty({
    description: 'Unique meter number printed on the device',
    type: 'string',
    example: '2024',
  })
  @IsString()
  meterNumber!: string;

  @ApiProperty({
    description: 'Full name of the person using the meter',
    type: 'string',
    example: 'Joe',
  })
  @IsString()
  memberName!: string;

  @ApiProperty({
    description: 'Contact phone number of the meter holder',
    type: 'string',
    example: '09765336447',
  })
  @IsString()
  phone!: string;

  @ApiProperty({
    description: 'Installation address of the meter',
    type: 'string',
    required: false,
    nullable: true,
    example: 'Mandalay',
  })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ enum: BillingType, default: BillingType.POSTPAID })
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(BillingType)
  billingType?: BillingType;
}
