import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AttendanceStatus } from 'generated/prisma/enums';
import { PaginationDto } from 'src/common/dto/pagination.dto';

export class AttendanceQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filter by employee',
    type: 'integer',
    example: 5,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userId?: number;

  @ApiPropertyOptional({
    description: 'Filter by session status',
    enum: AttendanceStatus,
  })
  @IsOptional()
  @IsEnum(AttendanceStatus)
  status?: AttendanceStatus;

  @ApiPropertyOptional({
    description: 'Filter by business date in Asia/Yangon',
    example: '2026-11-10',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  workDate?: string;
}

export class AttendanceReportQueryDto {
  @ApiProperty({
    description: 'First business date in the range (inclusive)',
    example: '2026-11-01',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  from!: string;

  @ApiProperty({
    description: 'Last business date in the range (inclusive)',
    example: '2026-11-30',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  to!: string;
}
