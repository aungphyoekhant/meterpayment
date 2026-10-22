import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString } from 'class-validator';

export class CreateNotificationDto {
  @ApiProperty({
    description: 'ID of the meter the notification is addressed to',
    type: 'integer',
    example: 10,
  })
  @IsInt()
  @IsNotEmpty()
  meterId!: number;

  @ApiProperty({
    description: 'Short title of the notification',
    type: 'string',
    example: 'Bill issued',
  })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty({
    description: 'Body of the notification',
    type: 'string',
    example: 'Your bill for this month is ready to pay.',
  })
  @IsString()
  @IsNotEmpty()
  message!: string;
}
