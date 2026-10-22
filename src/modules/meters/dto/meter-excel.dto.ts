import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { MeterStatus, Role } from 'generated/prisma/enums';

/**
 * Shape of a single row in the meter Excel import file.
 */
export class MeterExcelRowDto {
  @ApiProperty({
    description: 'Unique meter number printed on the device',
    type: 'string',
    example: '2024',
  })
  @IsString()
  meterNumber!: string;

  @ApiProperty({
    description: 'Full name of the person using the meter',
    type: 'string',
    example: 'Joe',
  })
  @IsString()
  memberName!: string;

  @ApiPropertyOptional({
    description: 'Contact phone number of the meter holder',
    type: 'string',
    example: '09765336447',
  })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({
    description: 'Installation address of the meter',
    type: 'string',
    example: 'Mandalay',
  })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({
    description: 'Operational status of the meter',
    type: 'string',
    enum: MeterStatus,
    example: MeterStatus.ACTIVE,
  })
  @IsEnum(MeterStatus)
  @IsOptional()
  status?: MeterStatus;

  @ApiPropertyOptional({
    description: 'Role of the meter holder',
    type: 'string',
    enum: Role,
    example: Role.MEMBER,
  })
  @IsEnum(Role)
  @IsOptional()
  role?: Role;

  @ApiPropertyOptional({
    description:
      'ID of the owner this meter belongs to. A user is created when absent.',
    type: 'integer',
    example: 1,
  })
  @IsInt()
  @IsOptional()
  userId?: number;
}
