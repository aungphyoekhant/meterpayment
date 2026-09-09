import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { CreateBillResponseDto } from './dto/create-response-bill.dto';

@Injectable()
export class BillsService {
    constructor(
        private readonly prisma: PrismaService,
    ){}

    async createBill(dto: CreateBillDto): Promise<CreateBillResponseDto> {
        return await this.prisma.$transaction(async (tx) => {
          const currentReadingRecord = await tx.meterReading.findUnique({
            where: { id: dto.readingId },
          });
    
          if (!currentReadingRecord) {
            throw new NotFoundException('Meter reading not found');
          }
    
          const currentReading = Number(currentReadingRecord.reading);
    
          const previousReadingRecord = await tx.meterReading.findFirst({
            where: {
              meterId: dto.meterId,
              readingDate: {
                lt: currentReadingRecord.readingDate,
              },
            },
            orderBy: {
              readingDate: 'desc',
            },
          });
    
          const previousReading = previousReadingRecord ? Number(previousReadingRecord.reading) : 0;
    
          const usage = currentReading - previousReading;
          const amount = usage * Number(dto.unitPrice);
    
          const newBill = await tx.bill.create({
            data: {
              meterId: dto.meterId,
              readingId: dto.readingId,
              previousReading: previousReading,
              currentReading: currentReading,
              usage: usage,
              unitPrice: dto.unitPrice,
              amount: amount,
              dueDate: new Date(dto.dueDate),
            },
          });
    
          return {
            message: 'Bill created successfully',
            data: {
              ...newBill,
              previousReading: Number(newBill.previousReading),
              currentReading: Number(newBill.currentReading),
              usage: Number(newBill.usage),
              unitPrice: Number(newBill.unitPrice),
              amount: Number(newBill.amount),
              totalAmount: Number(newBill.amount),
            },
          };
        });
      }

    async getAllBills(dto: PaginationDto) {
        return paginate(this.prisma.bill, dto, {
          include: {
            meter: true,
            reading: true,
            payments: true,
          },
          orderBy: { createdAt: 'desc' }, 
        });
      }

    async getBill(id : number){
        const bill = await this.prisma.bill.findUnique({
            where : { id : id},
        })

        if (!bill) {
            throw new NotFoundException(`Bill with ID  not found`);
        }

        return bill;
    }
}