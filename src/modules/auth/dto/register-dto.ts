import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({
    description: 'Full name of the account owner',
    type: 'string',
    example: 'Alex',
  })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({
    description: 'Email address used to log in',
    type: 'string',
    format: 'email',
    example: 'alex@gmail.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    description: 'Contact phone number',
    type: 'string',
    required: false,
    nullable: true,
    example: '09765336446',
  })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({
    description: 'Password used to log in',
    type: 'string',
    format: 'password',
    example: 'password',
    minLength: 6,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(6, { message: 'Password must be at least 6 characters long' })
  password!: string;

  @ApiProperty({ description: 'Owner registration key', format: 'password' })
  @IsString()
  @IsNotEmpty()
  registrationKey!: string;
}
