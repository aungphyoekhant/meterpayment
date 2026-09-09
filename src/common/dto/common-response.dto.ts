import { ApiProperty } from '@nestjs/swagger';

export class ApiResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ example: 200 })
  statusCode!: number;

  @ApiProperty({ example: '/api/v1/resource/path' })
  url!: string; 

  @ApiProperty({ example: 'Operation successful' })
  message!: string;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T02:00:30.521Z',
  })
  timestamp!: string;

}
