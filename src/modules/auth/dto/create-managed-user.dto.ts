import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateManagedUserDto {
  @ApiProperty({ example: 'Example Employee' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'employee@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 6, example: 'password123' })
  @IsString()
  @MinLength(6)
  password!: string;

  @ApiPropertyOptional({ example: '09123456789' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ enum: ['MEMBER', 'EMPLOYEE', 'CASHIER'], example: 'EMPLOYEE' })
  @IsEnum(['MEMBER', 'EMPLOYEE', 'CASHIER'])
  role!: 'MEMBER' | 'EMPLOYEE' | 'CASHIER';
}
