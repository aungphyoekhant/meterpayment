import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { NfcDeviceStatus } from 'generated/prisma/enums';

export class UpdateDeviceStatusDto {
  @ApiProperty({
    description: 'New device state; only ACTIVE devices can submit assertions',
    enum: NfcDeviceStatus,
    example: NfcDeviceStatus.MAINTENANCE,
  })
  @IsEnum(NfcDeviceStatus)
  status!: NfcDeviceStatus;
}
