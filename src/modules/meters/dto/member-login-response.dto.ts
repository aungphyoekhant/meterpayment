import { ApiProperty } from '@nestjs/swagger';

export class MemberLoginResponseDto {
  @ApiProperty({
    description: 'Unique meter number printed on the device',
    type: 'string',
    example: '2024',
  })
  meterNumber!: string;

  @ApiProperty({
    description: 'Contact phone number registered for the meter',
    type: 'string',
    example: '09765336447',
  })
  phone!: string;
}
