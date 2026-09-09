import { IsInt, IsNumber, IsNotEmpty, IsDate } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateBillDto {
  @IsInt()
  meterId!: number;

  @IsInt()
  readingId!: number;

  @IsNumber()
  unitPrice!: number;

  @IsNotEmpty()
  @Type(() => Date)
  @IsDate()
  dueDate!: Date;
}