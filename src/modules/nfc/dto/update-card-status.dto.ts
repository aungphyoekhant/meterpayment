import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { NfcCardStatus } from 'generated/prisma/enums';

export class UpdateCardStatusDto {
  @ApiProperty({
    description:
      'New card state. BLOCKED/LOST cards are rejected on every scan; history is preserved.',
    enum: NfcCardStatus,
    example: NfcCardStatus.BLOCKED,
  })
  @IsEnum(NfcCardStatus)
  status!: NfcCardStatus;
}
