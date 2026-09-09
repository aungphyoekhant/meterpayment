import { Type } from 'class-transformer';
import { IsDate, IsInt, IsNotEmpty, IsNumber } from 'class-validator';

export class CreateMeterReadingDto {
  @IsInt()
  meterId!: number;

  @IsNumber()
  reading!: number;

  @IsNotEmpty()
  @Type(() => Date)
  @IsDate()
  readingDate!: Date;
}