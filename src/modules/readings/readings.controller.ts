import {
  Controller,
  Body,
  Post,
  UseGuards,
  Get,
  Param,
  Delete,
  ParseIntPipe,
  Query,
  HttpStatus,
} from '@nestjs/common';
import { ReadingsService } from './readings.service';
import { CreateMeterReadingDto } from './dto/create-meter-reading.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import {
  ApiPaginatedResponse,
  ApiSingleResponse,
} from 'src/common/decorators/api-response.decorator';
import { MeterReadingDataDto } from './dto/meter-reading-response.dto';
@Controller('readings')
export class ReadingsController {
  constructor(private readonly readingService: ReadingsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Meter reading created successfully')
  @ApiSingleResponse(
    'Meter reading created successfully',
    MeterReadingDataDto,
    '/api/v1/readings',
    HttpStatus.CREATED,
  )
  async createReading(@Body() dto: CreateMeterReadingDto) {
    return this.readingService.createReading(dto);
  }

  @Get('all')
  @ResponseMessage('Meter readings retrieved successfully')
  @ApiPaginatedResponse(
    'Meter readings retrieved successfully',
    MeterReadingDataDto,
    '/api/v1/readings/all',
  )
  async getReadings(@Query() dto: PaginationDto) {
    return this.readingService.getReadings(dto);
  }

  @Get(':id')
  @ResponseMessage('Meter reading retrieved successfully')
  @ApiSingleResponse(
    'Meter reading retrieved successfully',
    MeterReadingDataDto,
    '/api/v1/readings/:id',
  )
  async getReading(@Param('id', ParseIntPipe) id: number) {
    return this.readingService.getReadingById(id);
  }

  @Delete(':id')
  @ResponseMessage('Meter reading deleted successfully')
  @ApiSingleResponse(
    'Meter reading deleted successfully',
    Object,
    '/api/v1/readings/:id',
  )
  async deleteReading(@Param('id', ParseIntPipe) id: number) {
    return this.readingService.deleteReading(id);
  }
}
