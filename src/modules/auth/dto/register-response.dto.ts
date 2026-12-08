import { ApiProperty } from '@nestjs/swagger';
import { Role, UserStatus } from 'generated/prisma/enums';

export class RegisterDataDto {
  @ApiProperty({
    description: 'User ID',
    type: 'number',
    example: 1,
  })
  id!: number;

  @ApiProperty({
    description: 'Full name of the account owner',
    type: 'string',
    example: 'Alex',
  })
  name!: string;

  @ApiProperty({
    description: 'Email address used to log in',
    type: 'string',
    format: 'email',
    example: 'alex@gmail.com',
  })
  email!: string;

  @ApiProperty({
    description: 'Contact phone number',
    type: 'string',
    required: false,
    nullable: true,
    example: '09765336446',
  })
  phone!: string | null;

  @ApiProperty({
    description: 'Role assigned to the user',
    type: 'string',
    enum: Role,
    example: Role.OWNER,
  })
  role!: Role;

  @ApiProperty({
    description: 'Account status',
    type: 'string',
    enum: UserStatus,
    example: UserStatus.ACTIVE,
  })
  status!: UserStatus;

  @ApiProperty({
    description: 'ISO-8601 timestamp of when the account was created',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T01:49:32.831Z',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of the last update',
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T01:49:32.831Z',
  })
  updatedAt!: Date;

  @ApiProperty({
    description: 'ISO-8601 timestamp of soft deletion, if deleted',
    type: 'string',
    format: 'date-time',
    required: false,
    nullable: true,
    example: null,
  })
  deletedAt!: Date | null;
}

export class RegisterResponseDto {
  @ApiProperty({
    description: 'Data payload wrapper',
    type: () => RegisterDataDto,
    example: {
      id: 1,
      name: 'Alex',
      email: 'alex@gmail.com',
      phone: '09765336446',
      role: Role.OWNER,
      status: UserStatus.ACTIVE,
      createdAt: '2026-09-08T01:49:32.831Z',
      updatedAt: '2026-09-08T01:49:32.831Z',
    },
  })
  data!: RegisterDataDto;
}
