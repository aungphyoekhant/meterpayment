import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsPositive } from 'class-validator';

export class PreviewPaymentDto {
  @ApiProperty({
    description: 'ID of the meter the cashier selected',
    type: 'integer',
    example: 10,
  })
  @IsInt()
  meterId!: number;

  @ApiPropertyOptional({
    description: 'Postpaid only: focus the preview on one bill',
    type: 'integer',
    example: 12,
  })
  @IsOptional()
  @IsInt()
  billId?: number;

  @ApiPropertyOptional({
    description: 'Prepaid only: proposed recharge amount',
    type: 'number',
    example: 10000,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount?: number;
}
