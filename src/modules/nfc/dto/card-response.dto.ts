import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NfcCardStatus, NfcCardType } from 'generated/prisma/enums';

export class CardResponseDto {
  @ApiProperty({ description: 'Card record ID', type: 'integer', example: 1 })
  id!: number;

  @ApiProperty({
    description: 'Stable public UUID encoded in attendance QR codes',
    format: 'uuid',
  })
  publicId!: string;

  @ApiProperty({
    description: 'Card lookup identifier',
    example: 'CARD-000123',
  })
  cardIdentifier!: string;

  @ApiProperty({ description: 'Card type', enum: NfcCardType })
  cardType!: NfcCardType;

  @ApiProperty({ description: 'Card state', enum: NfcCardStatus })
  status!: NfcCardStatus;

  @ApiProperty({ description: 'Assigned user ID', type: 'integer', example: 5 })
  userId!: number;

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  meterId!: number | null;

  @ApiProperty({ description: 'Assigned user name', example: 'Aung Aung' })
  userName!: string;

  @ApiProperty({
    description: 'Issued timestamp',
    type: 'string',
    format: 'date-time',
  })
  issuedAt!: Date;

  @ApiPropertyOptional({
    description: 'Blocked timestamp',
    type: 'string',
    format: 'date-time',
    nullable: true,
  })
  blockedAt!: Date | null;

  @ApiPropertyOptional({
    description: 'Expiry timestamp',
    type: 'string',
    format: 'date-time',
    nullable: true,
  })
  expiresAt!: Date | null;

  @ApiPropertyOptional({
    description: 'Last successful scan timestamp',
    type: 'string',
    format: 'date-time',
    nullable: true,
  })
  lastUsedAt!: Date | null;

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
