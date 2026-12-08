import { ApiExtraModels, ApiProperty } from '@nestjs/swagger';
import {
  BillStatus,
  MeterStatus,
  PaymentMethod,
  PaymentStatus,
  Role,
} from 'generated/prisma/enums';
import { CreateMeterDataDto } from 'src/modules/meters/dto/create-meter-response.dto';
import { MeterReadingDataDto } from 'src/modules/readings/dto/meter-reading-response.dto';
import { PaymentDataDto } from 'src/modules/payments/dto/payment-response.dto';

export class BillSummaryDto {
  @ApiProperty({ example: 128 })
  total!: number;

  @ApiProperty({ example: 24 })
  open!: number;
}

export class BillDataDto {
  @ApiProperty({
    description: 'Bill ID',
    type: 'integer',
    example: 1,
  })
  id!: number;

  @ApiProperty({
    description: 'ID of the meter the bill is issued for',
    type: 'integer',
    example: 10,
  })
  meterId!: number;

  @ApiProperty({
    description: 'ID of the reading this bill is calculated from',
    type: 'integer',
    example: 45,
  })
  readingId!: number;

  @ApiProperty({
    description:
      'Meter reading before this billing period, serialised as a decimal string',
    type: 'string',
    example: '100.500',
  })
  previousReading!: string;

  @ApiProperty({
    description:
      'Meter reading at the end of this billing period, serialised as a decimal string',
    type: 'string',
    example: '150.250',
  })
  currentReading!: string;

  @ApiProperty({
    description:
      'Consumption billed by this bill, serialised as a decimal string',
    type: 'string',
    example: '49.750',
  })
  usage!: string;

  @ApiProperty({
    description: 'Price charged per unit of consumption, as a decimal string',
    type: 'string',
    example: '1.50',
  })
  unitPrice!: string;

  @ApiProperty({
    description: 'Amount payable for this bill, as a decimal string',
    type: 'string',
    example: '74.63',
  })
  amount!: string;

  @ApiProperty({
    description: 'Current payment status of the bill',
    type: 'string',
    enum: BillStatus,
    example: BillStatus.UNPAID,
  })
  status!: BillStatus;

  @ApiProperty({
    description: 'Date the bill must be paid by',
    type: 'string',
    format: 'date-time',
    example: '2026-09-30T00:00:00.000Z',
  })
  dueDate!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of when the bill was created',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T08:08:52.831Z',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of the last update',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T08:08:52.831Z',
  })
  updatedAt!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of soft deletion, if deleted',
    type: 'string',
    format: 'date-time',
    required: false,
    nullable: true,
    example: null,
  })
  deletedAt!: Date | null;
}

/**
 * Bill row as returned by the list endpoint, which includes the related
 * meter, the reading it was calculated from, and the payments made against it.
 */
@ApiExtraModels(CreateMeterDataDto, MeterReadingDataDto, PaymentDataDto)
export class BillListItemDto extends BillDataDto {
  @ApiProperty({
    description: 'Meter the bill is issued for',
    type: () => CreateMeterDataDto,
    example: {
      id: 10,
      meterNumber: '2024',
      memberName: 'Joe',
      phone: '09765336447',
      address: 'Mandalay',
      status: MeterStatus.ACTIVE,
      role: Role.MEMBER,
      userId: 1,
      createdAt: '2026-09-08T06:33:32.152Z',
      updatedAt: '2026-09-08T06:33:32.152Z',
    },
  })
  meter!: CreateMeterDataDto;

  @ApiProperty({
    description: 'Reading the bill was calculated from',
    type: () => MeterReadingDataDto,
    example: {
      id: 45,
      meterId: 10,
      reading: '1234.567',
      readingDate: '2026-09-08T00:00:00.000Z',
      createdAt: '2026-09-08T08:08:52.831Z',
    },
  })
  reading!: MeterReadingDataDto;

  @ApiProperty({
    description: 'Payments made against this bill',
    type: () => [PaymentDataDto],
    example: [
      {
        id: 7,
        billId: 1,
        amount: '74.63',
        paymentMethod: PaymentMethod.KPAY,
        receiptNumber: 'RCP-20260908-0001',
        transactionImage: null,
        status: PaymentStatus.APPROVED,
        paidAt: '2026-09-08T08:08:52.831Z',
        createdAt: '2026-09-08T08:08:52.831Z',
        updatedAt: '2026-09-08T08:08:52.831Z',
      },
    ],
  })
  payments!: PaymentDataDto[];
}
