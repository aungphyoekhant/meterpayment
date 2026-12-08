import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, Matches } from 'class-validator';

export class PreviewBillBatchDto {
  @ApiProperty({ example: '2026-11' })
  @Matches(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/)
  period!: string;

  @ApiProperty({ example: '150.00' })
  @Matches(/^(?:[1-9]\d{0,9}(?:\.\d{1,2})?|0\.(?:[1-9]\d?|0[1-9]))$/, {
    message:
      'unitPrice must be a positive decimal with at most two decimal places',
  })
  unitPrice!: string;

  @ApiProperty({ example: '2026-12-15' })
  @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  dueDate!: string;
}

export class IssueBillBatchDto extends PreviewBillBatchDto {
  @ApiProperty()
  @Matches(/^[a-f0-9]{64}$/)
  previewToken!: string;
}
