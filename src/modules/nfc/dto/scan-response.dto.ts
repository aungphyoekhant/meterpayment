import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BillingType } from 'generated/prisma/enums';

export class CustomerMeterSummaryDto {
  @ApiProperty({ description: 'Meter ID', type: 'integer', example: 10 })
  id!: number;

  @ApiProperty({ description: 'Meter number', example: 'WM-0001' })
  meterNumber!: string;

  @ApiProperty({ description: 'Billing model', enum: BillingType })
  billingType!: BillingType;

  @ApiPropertyOptional({
    description: 'Virtual prepaid balance (prepaid meters only)',
    example: '13000.00',
  })
  availableBalance?: string;

  @ApiPropertyOptional({
    description: 'Sum of unpaid bill amounts (postpaid meters only)',
    example: '10000.00',
  })
  outstandingAmount?: string;
}

export class ScanCustomerDto {
  @ApiProperty({ description: 'User ID', type: 'integer', example: 5 })
  id!: number;

  @ApiProperty({ description: 'Display name', example: 'Aung Aung' })
  displayName!: string;
}

export class ScanResponseDto {
  @ApiProperty({
    description: 'Identified customer',
    type: () => ScanCustomerDto,
  })
  customer!: ScanCustomerDto;

  @ApiProperty({
    description: 'Active meters belonging to the customer',
    type: () => [CustomerMeterSummaryDto],
  })
  meters!: CustomerMeterSummaryDto[];
}
