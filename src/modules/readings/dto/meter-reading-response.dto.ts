import { ApiProperty } from '@nestjs/swagger';

export class MeterReadingDataDto {
  @ApiProperty({
    description: 'Reading ID',
    type: 'integer',
    example: 45,
  })
  id!: number;

  @ApiProperty({
    description: 'ID of the meter the reading was taken from',
    type: 'integer',
    example: 10,
  })
  meterId!: number;

  @ApiProperty({
    description:
      'Meter reading value, serialised as a decimal string to avoid float rounding',
    type: 'string',
    example: '1234.567',
  })
  reading!: string;

  @ApiProperty({
    description: 'Date the reading was taken',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T00:00:00.000Z',
  })
  readingDate!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of when the reading was recorded',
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
