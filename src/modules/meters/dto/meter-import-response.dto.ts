import { ApiProperty } from '@nestjs/swagger';

export class MeterImportResponseDto {
  @ApiProperty({
    description: 'Number of meters inserted by the import',
    type: 'integer',
    example: 12,
  })
  insertedCount!: number;
}
