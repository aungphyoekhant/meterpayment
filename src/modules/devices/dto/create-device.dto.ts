import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { NfcDeviceType } from 'generated/prisma/enums';

export class CreateDeviceDto {
  @ApiProperty({
    description: 'Unique human-assigned device code',
    example: 'PAYMENT-COUNTER-01',
  })
  @IsString()
  @IsNotEmpty()
  deviceCode!: string;

  @ApiProperty({
    description: 'Display name of the device',
    example: 'Main counter reader',
  })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({
    description: 'What the device is allowed to do',
    enum: NfcDeviceType,
    example: NfcDeviceType.PAYMENT_COUNTER,
  })
  @IsEnum(NfcDeviceType)
  deviceType!: NfcDeviceType;

  @ApiPropertyOptional({
    description: 'Where the device is installed',
    example: 'Head office counter',
  })
  @IsOptional()
  @IsString()
  location?: string;
}
