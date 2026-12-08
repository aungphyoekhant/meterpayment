import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LedgerEntryType } from 'generated/prisma/enums';

export class MeterAccountResponseDto {
  @ApiProperty({ description: 'ID of the meter account', example: 1 })
  id!: number;

  @ApiProperty({ description: 'ID of the prepaid meter', example: 10 })
  meterId!: number;

  @ApiProperty({
    description:
      'Current balance. Negative means the member owes usage debt (ADR-0002).',
    example: '2500.00',
  })
  balance!: string;
}

export class LedgerEntryResponseDto {
  @ApiProperty({ description: 'ID of the ledger entry', example: 1 })
  id!: number;

  @ApiProperty({ description: 'ID of the meter account', example: 1 })
  accountId!: number;

  @ApiProperty({
    description: 'Kind of movement',
    enum: LedgerEntryType,
    example: LedgerEntryType.CREDIT,
  })
  entryType!: LedgerEntryType;

  @ApiProperty({ description: 'Amount moved', example: '1500.00' })
  amount!: string;

  @ApiProperty({
    description: 'Account balance right after this entry',
    example: '4000.00',
  })
  balanceAfter!: string;

  @ApiPropertyOptional({
    description: 'Payment that funded this entry, for recharges',
    example: 42,
    nullable: true,
  })
  paymentId!: number | null;

  @ApiPropertyOptional({
    description: 'Reading this entry charges for, for usage debits',
    example: 45,
    nullable: true,
  })
  readingId!: number | null;

  @ApiPropertyOptional({
    description: 'Human-readable note',
    example: 'Usage 10.000 units @ 150',
    nullable: true,
  })
  note!: string | null;

  @ApiProperty({
    description: 'When the entry was recorded',
    example: '2026-11-10T08:00:00.000Z',
  })
  createdAt!: Date;
}
