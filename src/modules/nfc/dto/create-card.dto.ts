import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { NfcCardType } from 'generated/prisma/enums';

export class CreateCardDto {
  @ApiPropertyOptional({
    description: 'Optional QR identifier. Omit to generate a UUID automatically.',
    example: 'employee-qr-001',
  })
  @IsOptional()
  @IsUUID()
  publicId?: string;

  @ApiProperty({
    description:
      'Lookup identifier read from the card by the reader bridge. This is an identifier, not proof of authentication.',
    example: 'CARD-000123',
  })
  @IsString()
  @IsNotEmpty()
  cardIdentifier!: string;

  @ApiProperty({
    description: 'Whether the card identifies a customer or an employee',
    enum: NfcCardType,
    example: NfcCardType.CUSTOMER,
  })
  @IsEnum(NfcCardType)
  cardType!: NfcCardType;

  @ApiProperty({
    description: 'ID of the user the card is assigned to',
    type: 'integer',
    example: 5,
  })
  @IsInt()
  userId!: number;

  @ApiPropertyOptional({ description: 'Existing meter ID for a customer card' })
  @IsOptional()
  @IsInt()
  @Min(1)
  meterId?: number;

  @ApiPropertyOptional({
    description: 'Optional expiry; expired cards are rejected on scan',
    type: 'string',
    format: 'date-time',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  expiresAt?: Date;
}
