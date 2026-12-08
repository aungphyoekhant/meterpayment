import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NfcDeviceStatus, NfcDeviceType } from 'generated/prisma/enums';

export class DeviceResponseDto {
  @ApiProperty({ description: 'Device ID', type: 'integer', example: 1 })
  id!: number;

  @ApiProperty({
    description: 'Unique device code',
    example: 'PAYMENT-COUNTER-01',
  })
  deviceCode!: string;

  @ApiProperty({ description: 'Display name', example: 'Main counter reader' })
  name!: string;

  @ApiProperty({ description: 'Device type', enum: NfcDeviceType })
  deviceType!: NfcDeviceType;

  @ApiPropertyOptional({ description: 'Installation location', nullable: true })
  location!: string | null;

  @ApiProperty({ description: 'Device state', enum: NfcDeviceStatus })
  status!: NfcDeviceStatus;

  @ApiPropertyOptional({
    description: 'Last verified assertion timestamp',
    type: 'string',
    format: 'date-time',
    nullable: true,
  })
  lastSeenAt!: Date | null;

  @ApiProperty({
    description: 'Created timestamp',
    type: 'string',
    format: 'date-time',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'Updated timestamp',
    type: 'string',
    format: 'date-time',
  })
  updatedAt!: Date;
}

export class DeviceRegistrationResponseDto extends DeviceResponseDto {
  @ApiProperty({
    description:
      'Ed25519 private key (PEM). Shown exactly once at registration or rotation; store it on the device, it is never persisted server-side.',
  })
  privateKey!: string;
}

export class RotateCredentialResponseDto {
  @ApiProperty({ description: 'Device ID', type: 'integer', example: 1 })
  id!: number;

  @ApiProperty({
    description: 'Unique device code',
    example: 'PAYMENT-COUNTER-01',
  })
  deviceCode!: string;

  @ApiProperty({
    description:
      'New Ed25519 private key (PEM), shown exactly once. The previous key is invalid immediately.',
  })
  privateKey!: string;
}

export class HeartbeatResponseDto {
  @ApiProperty({
    description: 'Unique device code',
    example: 'PAYMENT-COUNTER-01',
  })
  deviceCode!: string;

  @ApiProperty({ description: 'Device state', enum: NfcDeviceStatus })
  status!: NfcDeviceStatus;

  @ApiProperty({
    description: 'Server time recorded as last seen',
    type: 'string',
    format: 'date-time',
  })
  lastSeenAt!: Date;
}
