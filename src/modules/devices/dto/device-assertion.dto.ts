import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class DeviceAssertionDto {
  @ApiProperty({
    description: 'Unique code of the registered reader device',
    example: 'PAYMENT-COUNTER-01',
  })
  @IsString()
  @IsNotEmpty()
  deviceCode!: string;

  @ApiProperty({
    description:
      'Unique request identifier; a reused identifier is rejected as a replay',
    format: 'uuid',
    example: '3f6b1c2e-9d4a-4e7b-8c1f-2a5d9e0b7c34',
  })
  @IsUUID()
  requestId!: string;

  @ApiProperty({
    description:
      'ISO-8601 UTC timestamp; must be within 60 seconds of server time',
    example: '2026-11-10T08:30:00.000Z',
  })
  @IsISO8601()
  timestamp!: string;

  @ApiProperty({
    description:
      'Base64 Ed25519 signature over the dot-joined values deviceCode.requestId.timestamp plus any endpoint-specific fields, made with the device private key',
  })
  @IsString()
  @IsNotEmpty()
  signature!: string;
}
