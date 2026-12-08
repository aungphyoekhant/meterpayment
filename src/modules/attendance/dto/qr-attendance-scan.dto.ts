import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID } from 'class-validator';

export class QrAttendanceScanDto {
  @ApiProperty({
    description: 'Client-generated UUID used to reject replayed submissions',
    format: 'uuid',
  })
  @IsUUID()
  requestId!: string;

  @ApiProperty({
    description: 'Public UUID encoded in the employee attendance QR code',
    format: 'uuid',
  })
  @IsUUID()
  cardPublicId!: string;

  @ApiProperty({
    description: 'Active attendance reader to associate with this scan',
    type: 'integer',
  })
  @IsInt()
  deviceId!: number;
}
