import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { CreateMeterReadingDto } from './dto/create-meter-reading.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { read } from 'fs';

@Injectable()
export class ReadingsService {
    constructor(
        private readonly prisma : PrismaService,
    ){}

    async createReading(dto: CreateMeterReadingDto) {
        const readingDate = new Date(dto.readingDate);
    
        const existingReading = await this.prisma.meterReading.findFirst({
            where: {
                meterId: dto.meterId,
                reading: dto.reading, 
            },
        });
    
        if (existingReading) {
            throw new BadRequestException('Reading already exists');
        }
        
        const newReading = await this.prisma.meterReading.create({
            data: {
                meterId: dto.meterId,
                reading: dto.reading,
                readingDate: readingDate,
            },
        });
      
        return newReading;
    }

    async getReadings(
        dto : PaginationDto,
    ){
        return paginate(this.prisma.meterReading, dto, {
            orderBy : {
                readingDate : 'desc',
            }
        })
    }

    async getReadingById(id :number){
        const reading = await this.prisma.meterReading.findUnique({
            where : {
                id : id
            }
        })

        if (!reading) {
            throw new NotFoundException(`Meter reading with ID  not found`);
        }

        return reading;
    }

    async deleteReading(id : number){
        const deleteReading = await this.prisma.meterReading.delete({
            where : {
                id : id
            }
        })

        if (!deleteReading) {
            throw new NotFoundException(`Meter reading with ID  not found`);
        }

        return {
            message : "Meter reading deleted successfully",
        }
    }
}