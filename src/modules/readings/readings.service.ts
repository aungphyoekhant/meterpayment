import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MeterReading } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { CACHE_TTL } from 'src/modules/redis/redis.constants';
import { RedisKeys } from 'src/modules/redis/redis.keys';
import { RedisService } from 'src/modules/redis/redis.service';
import { CreateMeterReadingDto } from './dto/create-meter-reading.dto';

type ReadingListPage = Awaited<ReturnType<typeof paginate>>;

@Injectable()
export class ReadingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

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

  async getReadingById(id: number) {
    const cacheKey = RedisKeys.readings.byId(id);
    const cached = await this.redis.get<MeterReading>(cacheKey);
    if (cached) {
      return cached;
    }

    const reading = await this.prisma.meterReading.findUnique({
      where: {
        id: id,
      },
    });

    if (!reading) {
      throw new NotFoundException(`Meter reading with ID  not found`);
    }

    await this.redis.set(cacheKey, reading, CACHE_TTL.entity);

    return reading;
  }

  async deleteReading(id: number) {
    const deleteReading = await this.prisma.meterReading.delete({
      where: {
        id: id,
      },
    });

    if (!deleteReading) {
      throw new NotFoundException(`Meter reading with ID  not found`);
    }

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
