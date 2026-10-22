import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsInt, IsNotEmpty, IsNumber } from 'class-validator';

export class CreateBillDto {
  @ApiProperty({
    description: 'ID of the meter the bill is issued for',
    type: 'number',
    example: 10,
  })
  @IsInt()
  meterId!: number;

  @ApiProperty({
    description: 'ID of the reading this bill is calculated from',
    type: 'number',
    example: 45,
  })
  @IsInt()
  readingId!: number;

  @ApiProperty({
    description: 'Price charged per unit of consumption',
    type: 'number',
    example: 1.5,
  })
  @IsNumber()
  unitPrice!: number;

  @ApiProperty({
    description: 'Date the bill must be paid by',
    type: 'string',
    format: 'date-time',
    example: '2026-09-30T00:00:00.000Z',
  })
  @IsNotEmpty()
  @Type(() => Date)
  @IsDate()
  dueDate!: Date;
}
