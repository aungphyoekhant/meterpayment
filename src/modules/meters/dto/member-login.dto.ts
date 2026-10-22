import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class MemberLoginDto {
  @ApiProperty({
    description: 'Unique meter number printed on the device',
    type: 'string',
    example: '2024',
  })
  @IsString()
  @IsNotEmpty()
  meterNumber!: string;

  @ApiProperty({
    description: 'Contact phone number registered for the meter',
    type: 'string',
    example: '09765336447',
  })
  @IsString()
  @IsNotEmpty()
  phone!: string;
}
