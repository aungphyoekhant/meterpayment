import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsInt, IsNotEmpty, IsNumber, Min } from 'class-validator';

export class CreateMeterReadingDto {
  @ApiProperty({
    description: 'ID of the meter the reading was taken from',
    type: 'integer',
    example: 10,
  })
  @IsInt()
  meterId!: number;

  @ApiProperty({
    description: 'Meter reading value at the time of capture',
    type: 'number',
    example: 1234.567,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  reading!: number;

  @ApiProperty({
    description: 'Date the reading was taken',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T00:00:00.000Z',
  })
  @IsNotEmpty()
  @Type(() => Date)
  @IsDate()
  readingDate!: Date;
}
