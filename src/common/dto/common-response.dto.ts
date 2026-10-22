import { ApiProperty } from '@nestjs/swagger';

export class ApiResponseDto {
  @ApiProperty({
    description: 'Whether the request succeeded',
    type: 'boolean',
    example: true,
  })
  success!: boolean;

  @ApiProperty({
    description: 'HTTP status code of the response',
    type: 'number',
    example: 200,
  })
  statusCode!: number;

  @ApiProperty({
    description: 'Path of the requested resource',
    type: 'string',
    example: '/api/v1/resource/path',
  })
  url!: string;

  @ApiProperty({
    description: 'Human readable result of the operation',
    type: 'string',
    example: 'Operation successful',
  })
  message!: string;

  @ApiProperty({
    description: 'ISO-8601 timestamp of when the response was produced',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T02:00:30.521Z',
  })
  timestamp!: string;
}
