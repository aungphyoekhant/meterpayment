import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { DeviceAssertionDto } from '../../devices/dto/device-assertion.dto';

export class ScanRequestDto extends DeviceAssertionDto {
  @ApiProperty({
    description:
      'Card identifier read by the bridge after it authenticated the card. The device signature must cover deviceCode.requestId.timestamp.cardIdentifier.',
    example: 'CARD-000123',
  })
  @IsString()
  @IsNotEmpty()
  cardIdentifier!: string;
}
