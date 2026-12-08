import { ApiProperty } from '@nestjs/swagger';

export class CardQrResponseDto {
  @ApiProperty({ format: 'uuid' })
  publicId!: string;

  @ApiProperty({ description: 'Data URL containing the printable QR code' })
  dataUrl!: string;
}
