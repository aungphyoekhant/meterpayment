import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class CreateCourseScheduleDto {
  @ApiProperty({ description: '0 Sunday through 6 Saturday', example: 2 })
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek!: number;

  @ApiProperty({ description: 'Minutes after midnight', example: 600 })
  @IsInt()
  @Min(0)
  @Max(1439)
  startMinute!: number;

  @ApiProperty({ description: 'Minutes after midnight', example: 780 })
  @IsInt()
  @Min(1)
  @Max(1440)
  endMinute!: number;
}

export class UpdateCourseScheduleDto {
  @IsOptional() @IsInt() @Min(0) @Max(6) dayOfWeek?: number;
  @IsOptional() @IsInt() @Min(0) @Max(1439) startMinute?: number;
  @IsOptional() @IsInt() @Min(1) @Max(1440) endMinute?: number;
}

export class CourseScheduleResponseDto {
  @ApiProperty() id!: number;
  @ApiProperty() courseId!: number;
  @ApiProperty() dayOfWeek!: number;
  @ApiProperty() startMinute!: number;
  @ApiProperty() endMinute!: number;
}
