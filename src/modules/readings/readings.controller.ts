import { Controller,Body, Post, UseGuards, Get, Param, Delete, ParseIntPipe, Query } from '@nestjs/common';
import { ReadingsService } from './readings.service';
import { CreateMeterReadingDto } from './dto/create-meter-reading.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PaginationDto } from 'src/common/dto/pagination.dto';


@Controller('readings')
export class ReadingsController {
    constructor(
        private readonly readingService : ReadingsService
    ){}

    @Post()
    @UseGuards(JwtAuthGuard)
    async createReading(
        @Body() dto : CreateMeterReadingDto,
    ){
        return this.readingService.createReading(dto)
    }

    @Get('all')
    async getReadings(
       @Query() dto : PaginationDto)
        {
        return this.readingService.getReadings(dto)
    }

    @Get(':id')
    async getReading(
        @Param('id') id : number,
    ){
        return this.readingService.getReadingById(id)
    }

    @Delete(':id')
    async deleteReading(
        @Param('id', ParseIntPipe) id : number,
    ){
      return this.readingService.deleteReading(id)
    }
}
