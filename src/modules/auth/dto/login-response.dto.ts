import { ApiProperty } from '@nestjs/swagger';

export class LoginUserResponseDto {
  @ApiProperty({ description: 'User ID', example: 1 })
  id!: number;

  @ApiProperty({ description: 'User email address', example: 'alex@gmail.com' })
  email!: string;

  @ApiProperty({ description: 'User role', example: 'OWNER' })
  role!: string;
}

export class LoginDataDto {
  @ApiProperty({
    description: 'JWT Access Token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  access_token!: string;

  @ApiProperty({
    description: 'JWT Refresh Token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  refresh_token!: string;

  @ApiProperty({
    description: 'Authenticated user profile details',
    type: () => LoginUserResponseDto,
  })
  user!: LoginUserResponseDto;
}

export class LoginResponseDto {

  @ApiProperty({
    description: 'Data payload wrapper',
    type: () => LoginDataDto,
  })
  data!: LoginDataDto; 
}