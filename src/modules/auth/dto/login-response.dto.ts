import { ApiProperty } from '@nestjs/swagger';
import { Role } from 'generated/prisma/enums';

export class LoginUserResponseDto {
  @ApiProperty({
    description: 'User ID',
    type: 'number',
    example: 1,
  })
  id!: number;

  @ApiProperty({
    description: 'User email address',
    type: 'string',
    format: 'email',
    example: 'alex@gmail.com',
  })
  email!: string;

  @ApiProperty({
    description: 'Role assigned to the user',
    type: 'string',
    enum: Role,
    example: Role.OWNER,
  })
  role!: Role;
}

export class LoginDataDto {
  @ApiProperty({
    description: 'JWT Access Token',
    type: 'string',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  access_token!: string;

  @ApiProperty({
    description: 'JWT Refresh Token',
    type: 'string',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  refresh_token!: string;

  @ApiProperty({
    description: 'Authenticated user profile details',
    type: () => LoginUserResponseDto,
    example: { id: 1, email: 'alex@gmail.com', role: Role.OWNER },
  })
  user!: LoginUserResponseDto;
}

export class LoginResponseDto {
  @ApiProperty({
    description: 'Data payload wrapper',
    type: () => LoginDataDto,
    example: {
      access_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      refresh_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      user: { id: 1, email: 'alex@gmail.com', role: Role.OWNER },
    },
  })
  data!: LoginDataDto;
}
