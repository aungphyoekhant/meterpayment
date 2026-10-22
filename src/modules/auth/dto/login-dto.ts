import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'The user email address',
    type: 'string',
    format: 'email',
    example: 'user@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    description: 'The user password',
    type: 'string',
    format: 'password',
    example: 'password',
    minLength: 6,
  })
  @IsString()
  @IsNotEmpty()
  password!: string;
}
