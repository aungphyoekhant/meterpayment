import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MeterReading, Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { CACHE_TTL } from 'src/modules/redis/redis.constants';
import { RedisKeys } from 'src/modules/redis/redis.keys';
import { RedisService } from 'src/modules/redis/redis.service';
import { CreateMeterReadingDto } from './dto/create-meter-reading.dto';
import { billPeriodForReading } from '../bills/bill-review-mode';

type ReadingListPage = Awaited<ReturnType<typeof paginate>>;

@Injectable()
export class ReadingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async createReading(dto: CreateMeterReadingDto) {
    const readingDate = new Date(dto.readingDate);

    const newReading = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Meter" WHERE id = ${dto.meterId} FOR UPDATE`;
      const meter = await tx.meter.findFirst({
        where: { id: dto.meterId, deletedAt: null },
        select: { id: true },
      });
      if (!meter) throw new NotFoundException('Meter not found');

      const issued = await tx.bill.findUnique({
        where: {
          meterId_billingPeriod: {
            meterId: dto.meterId,
            billingPeriod: billPeriodForReading(readingDate),
          },
        },
        select: { id: true },
      });
      if (issued) {
        throw new ConflictException('A bill has already been issued for this meter and period');
      }

      const existing = await tx.meterReading.findFirst({
        where: { meterId: dto.meterId, readingDate },
        select: { id: true },
      });
      if (existing)
        throw new BadRequestException('A reading already exists at this time');

      const activeReadings = { meterId: dto.meterId, deletedAt: null };
      const settledLaterReading = await tx.meterReading.findFirst({
        where: {
          ...activeReadings,
          readingDate: { gt: readingDate },
          OR: [{ bill: { isNot: null } }, { ledgerEntry: { isNot: null } }],
        },
        select: { id: true },
      });
      if (settledLaterReading) {
        throw new BadRequestException(
          'Reading predates usage that has already been billed',
        );
      }

      const previous = await tx.meterReading.findFirst({
        where: { ...activeReadings, readingDate: { lt: readingDate } },
        orderBy: { reading: 'desc' },
        select: { reading: true },
      });
      const next = await tx.meterReading.findFirst({
        where: { ...activeReadings, readingDate: { gt: readingDate } },
        orderBy: { readingDate: 'asc' },
        select: { reading: true },
      });
      if (previous?.reading.gt(dto.reading) || next?.reading.lt(dto.reading)) {
        throw new BadRequestException(
          'Reading is outside the range of surrounding readings',
        );
      }

      return tx.meterReading.create({
        data: { meterId: dto.meterId, reading: dto.reading, readingDate },
      });
    });

    await this.clearReadingsCache(dto.meterId);

    return newReading;
  }

  async getReadings(dto: PaginationDto) {
    const cacheKey = RedisKeys.readings.list(dto);
    const cached = await this.redis.get<ReadingListPage>(cacheKey);
    if (cached) {
      return cached;
    }

    const result = await paginate(this.prisma.meterReading, dto, {
      orderBy: {
        readingDate: 'desc',
      },
    });

    await this.redis.set(cacheKey, result, CACHE_TTL.list);

    return result;
  }

  findLatestForMeters(tx: Prisma.TransactionClient, meterIds: number[], readingDate: Prisma.DateTimeFilter) {
    return tx.meterReading.findMany({
      where: { meterId: { in: meterIds }, deletedAt: null, readingDate },
      orderBy: { readingDate: 'desc' },
      distinct: ['meterId'],
      select: { id: true, meterId: true, reading: true, readingDate: true },
    });
  }

  async getReadingById(id: number) {
    const cacheKey = RedisKeys.readings.byId(id);
    const cached = await this.redis.get<MeterReading>(cacheKey);
    if (cached) {
      return cached;
    }

    const reading = await this.prisma.meterReading.findFirst({
      where: {
        id: id,
        deletedAt: null,
      },
    });

    if (!reading) {
      throw new NotFoundException(`Meter reading with ID  not found`);
    }

    await this.redis.set(cacheKey, reading, CACHE_TTL.entity);

    return reading;
  }

  async deleteReading(id: number) {
    const deleteReading = await this.prisma.$transaction(async (tx) => {
      const reading = await tx.meterReading.findFirst({
        where: { id, deletedAt: null },
        select: { meterId: true, readingDate: true },
      });
      if (!reading) throw new NotFoundException('Meter reading not found');

      await tx.$queryRaw`SELECT id FROM "Meter" WHERE id = ${reading.meterId} FOR UPDATE`;
      const settledReading = await tx.meterReading.findFirst({
        where: {
          meterId: reading.meterId,
          deletedAt: null,
          readingDate: { gte: reading.readingDate },
          OR: [{ bill: { isNot: null } }, { ledgerEntry: { isNot: null } }],
        },
        select: { id: true },
      });
      if (settledReading) {
        throw new BadRequestException(
          'Reading is part of usage that has already been billed',
        );
      }

      return tx.meterReading.delete({ where: { id } });
    });

    await this.clearReadingsCache(deleteReading.meterId);

    return {
      message: 'Meter reading deleted successfully',
    };
  }

  private async clearReadingsCache(meterId: number) {
    // getMeter() embeds readings, so its cached copy dies with them.
    await Promise.all([
      this.redis.deleteByPrefix(RedisKeys.readings.allPrefix),
      this.redis.delete(RedisKeys.meters.byId(meterId)),
    ]);
  }
}
