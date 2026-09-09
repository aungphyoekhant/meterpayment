import { IsString, IsOptional, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class CreateMeterDto {
    @ApiProperty({ example: '2024'})
    @IsString()
    meterNumber!: string;

    @ApiProperty({ example: 'Joe' })
    @IsString()
    memberName!: string;

    @ApiProperty({ example: '09765336447' })
    @IsString()
    phone!: string;

    @ApiProperty({ example: 'Mandalay', required: false, nullable: true })
    @IsString()
    @IsOptional()
    address?: string; 

    // @ApiProperty({ example: 1, required: false, nullable: true })
    // @IsOptional()
    // @IsNumber()
    // @Type(() => Number)
    // userId?: number;
}