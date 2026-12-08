import { ApiProperty } from '@nestjs/swagger';
import { BillStatus, BillingType } from 'generated/prisma/enums';

export class PrepaidPreviewResponseDto {
  @ApiProperty({
    description: 'Discriminates the preview variant',
    enum: [BillingType.PREPAID],
    example: BillingType.PREPAID,
  })
  billingType!: 'PREPAID';

  @ApiProperty({ description: 'ID of the meter', example: 10 })
  meterId!: number;

  @ApiProperty({ description: 'Meter number', example: 'M-007' })
  meterNumber!: string;

  @ApiProperty({
    description: 'Current virtual balance; negative means debt (ADR-0002)',
    example: '5000.00',
  })
  currentBalance!: string;

  @ApiProperty({
    description: 'Proposed recharge amount, when one was given',
    example: '10000.00',
    nullable: true,
  })
  rechargeAmount!: string | null;

  @ApiProperty({
    description: 'Balance after the proposed recharge',
    example: '15000.00',
    nullable: true,
  })
  projectedBalance!: string | null;
}

export class OutstandingBillDto {
  @ApiProperty({ description: 'ID of the bill', example: 12 })
  id!: number;

  @ApiProperty({
    description: 'Full bill amount; partial payments are not supported',
    example: '3075.00',
  })
  amount!: string;

  @ApiProperty({
    description: 'Date the bill is due',
    example: '2026-12-01T00:00:00.000Z',
  })
  dueDate!: Date;

  @ApiProperty({
    description: 'Current bill status',
    enum: BillStatus,
    example: BillStatus.UNPAID,
  })
  status!: BillStatus;
}

export class PostpaidPreviewResponseDto {
  @ApiProperty({
    description: 'Discriminates the preview variant',
    enum: [BillingType.POSTPAID],
    example: BillingType.POSTPAID,
  })
  billingType!: 'POSTPAID';

  @ApiProperty({ description: 'ID of the meter', example: 10 })
  meterId!: number;

  @ApiProperty({ description: 'Meter number', example: 'M-007' })
  meterNumber!: string;

  @ApiProperty({
    description: 'Outstanding bills, oldest due date first',
    type: [OutstandingBillDto],
  })
  bills!: OutstandingBillDto[];
}

export type PaymentPreviewResponse =
  PrepaidPreviewResponseDto | PostpaidPreviewResponseDto;
