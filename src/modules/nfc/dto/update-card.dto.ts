import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { NfcCardType } from 'generated/prisma/enums';

export class UpdateCardDto {
  @ApiPropertyOptional({ example: 'CARD-000123' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  cardIdentifier?: string;

  @ApiPropertyOptional({ enum: NfcCardType })
  @IsOptional()
  @IsEnum(NfcCardType)
  cardType?: NfcCardType;

  @ApiPropertyOptional({ type: 'integer' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userId?: number;

  @ApiPropertyOptional({ description: 'Existing meter ID, or null to unlink', nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  meterId?: number | null;

  @ApiPropertyOptional({ type: 'string', format: 'date-time', nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  expiresAt?: Date | null;
}
