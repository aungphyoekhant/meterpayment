import { Injectable, NotFoundException } from '@nestjs/common';
import { Bill } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { CreateBillResponseDto } from './dto/create-response-bill.dto';
import { CACHE_TTL } from 'src/modules/redis/redis.constants';
import { RedisKeys } from 'src/modules/redis/redis.keys';
import { RedisService } from 'src/modules/redis/redis.service';

type BillListPage = Awaited<ReturnType<typeof paginate>>;

@Injectable()
export class BillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async createBill(dto: CreateBillDto): Promise<CreateBillResponseDto> {
    const result = await this.prisma.$transaction(async (tx) => {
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

      const previousReading = previousReadingRecord
        ? Number(previousReadingRecord.reading)
        : 0;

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

    await this.clearBillCache(dto.meterId);

    return result;
  }

  async getAllBills(dto: PaginationDto) {
    const cacheKey = RedisKeys.bills.list(dto);
    const cached = await this.redis.get<BillListPage>(cacheKey);
    if (cached) {
      return cached;
    }

    const result = await paginate(this.prisma.bill, dto, {
      include: {
        meter: true,
        reading: true,
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    await this.redis.set(cacheKey, result, CACHE_TTL.list);

    return result;
  }

  async getBill(id: number) {
    const cacheKey = RedisKeys.bills.byId(id);
    const cached = await this.redis.get<Bill>(cacheKey);
    if (cached) {
      return cached;
    }

    const bill = await this.prisma.bill.findUnique({
      where: { id: id },
    });

    if (!bill) {
      throw new NotFoundException(`Bill with ID  not found`);
    }

    await this.redis.set(cacheKey, bill, CACHE_TTL.entity);

    return bill;
  }

  private async clearBillCache(meterId: number) {
    // getMeter() embeds bills, so its cached copy dies with them.
    await Promise.all([
      this.redis.deleteByPrefix(RedisKeys.bills.allPrefix),
      this.redis.delete(RedisKeys.meters.byId(meterId)),
    ]);
  }
}
