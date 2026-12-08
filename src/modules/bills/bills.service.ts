import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Bill, Prisma } from 'generated/prisma/client';
import { BillingType, BillStatus } from 'generated/prisma/enums';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { CreateBillResponseDto } from './dto/create-response-bill.dto';
import { CACHE_TTL } from 'src/modules/redis/redis.constants';
import { RedisKeys } from 'src/modules/redis/redis.keys';
import { RedisService } from 'src/modules/redis/redis.service';
import { billPeriodForReading, requiresPostpaidBillReview } from './bill-review-mode';

type BillListPage = Awaited<ReturnType<typeof paginate>>;

@Injectable()
export class BillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async createBill(dto: CreateBillDto): Promise<CreateBillResponseDto> {
    if (requiresPostpaidBillReview()) {
      throw new ConflictException('Review and issue postpaid bills from a bill batch');
    }
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Meter" WHERE id = ${dto.meterId} FOR UPDATE`;
      const meter = await tx.meter.findFirst({
        where: { id: dto.meterId, deletedAt: null },
      });

      if (!meter) {
        throw new NotFoundException('Meter not found');
      }

      if (meter.billingType === BillingType.PREPAID) {
        throw new BadRequestException(
          'Prepaid meters are charged from their meter account, not billed',
        );
      }

      const currentReadingRecord = await tx.meterReading.findFirst({
        where: { id: dto.readingId, meterId: dto.meterId, deletedAt: null },
      });

      if (!currentReadingRecord) {
        throw new NotFoundException('Meter reading not found');
      }

      const existingBatchBill = await tx.bill.findUnique({
        where: {
          meterId_billingPeriod: {
            meterId: dto.meterId,
            billingPeriod: billPeriodForReading(currentReadingRecord.readingDate),
          },
        },
        select: { id: true },
      });
      if (existingBatchBill) {
        throw new BadRequestException('A batch bill already exists for this meter and period');
      }

      const currentReading = currentReadingRecord.reading;

      const previousReadingRecord = await tx.meterReading.findFirst({
        where: {
          meterId: dto.meterId,
          readingDate: {
            lt: currentReadingRecord.readingDate,
          },
          deletedAt: null,
        },
        orderBy: [{ reading: 'desc' }, { readingDate: 'desc' }],
      });

      const previousReading =
        previousReadingRecord?.reading ?? new Prisma.Decimal(0);

      const usage = currentReading.sub(previousReading);
      if (usage.lt(0)) {
        throw new BadRequestException(
          'Meter reading is lower than the previous reading',
        );
      }
      const amount = usage.mul(dto.unitPrice).toDecimalPlaces(2);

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

    await this.clearBillCache([dto.meterId]);

    return result;
  }

  async getBillSummary() {
    const groups = await this.prisma.bill.groupBy({
      by: ['status'],
      where: { deletedAt: null },
      _count: { _all: true },
    });

    return groups.reduce(
      (summary, { status, _count }) => ({
        total: summary.total + _count._all,
        open:
          status === BillStatus.PAID || status === BillStatus.CANCELLED
            ? summary.open
            : summary.open + _count._all,
      }),
      { total: 0, open: 0 },
    );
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

  async getMemberBills(meterId: number, dto: PaginationDto) {
    return paginate(
      this.prisma.bill,
      { ...dto, search: undefined, sortBy: undefined },
      {
        where: { meterId },
        include: { reading: true, payments: { where: { deletedAt: null } } },
        orderBy: { createdAt: 'desc' },
      },
    );
  }

  async getBill(id: number) {
    const cacheKey = RedisKeys.bills.byId(id);
    const cached = await this.redis.get<Bill>(cacheKey);
    if (cached) {
      return cached;
    }

    const bill = await this.prisma.bill.findFirst({
      where: { id: id, deletedAt: null },
    });

    if (!bill) {
      throw new NotFoundException(`Bill with ID  not found`);
    }

    await this.redis.set(cacheKey, bill, CACHE_TTL.entity);

    return bill;
  }

  async clearBillCache(meterIds: number[]) {
    // getMeter() embeds bills, so its cached copy dies with them.
    await Promise.all([
      this.redis.deleteByPrefix(RedisKeys.bills.allPrefix),
      this.redis.delete(...meterIds.map((meterId) => RedisKeys.meters.byId(meterId))),
    ]);
  }
}
