import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BillBatchSettingsDto {
  @ApiProperty()
  reviewRequired!: boolean;
}

class BatchReadingDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ example: '120.5' })
  reading!: string;

  @ApiProperty({ format: 'date-time' })
  date!: string;
}

class BillBatchRowDto {
  @ApiProperty()
  meterId!: number;

  @ApiProperty()
  meterNumber!: string;

  @ApiProperty()
  memberName!: string;

  @ApiProperty({ type: BatchReadingDto, nullable: true })
  opening!: BatchReadingDto | null;

  @ApiProperty({ type: BatchReadingDto, nullable: true })
  current!: BatchReadingDto | null;

  @ApiProperty({ enum: ['READY', 'SKIPPED'] })
  status!: 'READY' | 'SKIPPED';

  @ApiPropertyOptional({ example: '20' })
  usage?: string;

  @ApiPropertyOptional({ example: '3000.00' })
  amount?: string;

  @ApiPropertyOptional({ example: 'Missing opening reading' })
  reason?: string;
}

export class BillBatchPreviewDto {
  @ApiProperty()
  previewToken!: string;

  @ApiProperty({ type: [BillBatchRowDto] })
  rows!: BillBatchRowDto[];
}

class IssuedBillDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  meterId!: number;
}

export class BillBatchIssueResultDto {
  @ApiProperty({ type: [IssuedBillDto] })
  issued!: IssuedBillDto[];
}
