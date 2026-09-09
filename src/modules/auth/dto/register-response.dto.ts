import { ApiProperty } from '@nestjs/swagger';

export class RegisterDataDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Alex' })
  name!: string;

  @ApiProperty({ example: 'alex@gmail.com' })
  email!: string;

  @ApiProperty({ example: '09765336446', required: false, nullable: true })
  phone!: string | null;

  @ApiProperty({ example: 'some-refresh-token', required: false, nullable: true })
  refreshToken!: string | null;

  @ApiProperty({ example: 'OWNER' })
  role!: string;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T01:49:32.831Z',
  })
  createdAt!: Date; // Matches Prisma's Date type

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    example: '2026-09-08T01:49:32.831Z',
  })
  updatedAt!: Date; // Matches Prisma's Date type
}

export class RegisterResponseDto {

  @ApiProperty({
    description: 'Data payload wrapper',
    type: () => RegisterDataDto,
  })
  data!: RegisterDataDto;
}