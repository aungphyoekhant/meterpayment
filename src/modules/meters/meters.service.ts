import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { Prisma } from 'generated/prisma/client';
import { CACHE_TTL } from 'src/modules/redis/redis.constants';
import { RedisKeys } from 'src/modules/redis/redis.keys';
import { RedisService } from 'src/modules/redis/redis.service';
import { CreateMeterDto } from './dto/create-meter.dto';
import { UpdateMeterDto } from './dto/update-meter.dto';
import { MemberLoginDto } from './dto/member-login.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { CreateMeterDataDto } from './dto/create-meter-response.dto';
import { MeterImportResponseDto } from './dto/meter-import-response.dto';
import * as XLSX from 'xlsx';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

type MeterListPage = Awaited<ReturnType<typeof paginate>>;
type MeterListResponse = MeterListPage & { source: 'redis_cache' | 'database' };
type MeterDetail = Prisma.MeterGetPayload<{
  include: { readings: true; bills: true };
}>;

@Injectable()
export class MetersService {
  constructor(
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
  ) {}

  private async clearMetersCache() {
    // Awaited so no cached meter is served right after one changed.
    await this.redis.deleteByPrefix(RedisKeys.meters.allPrefix);
  }

  async createMeter(
    dto: CreateMeterDto,
    userId: number,
  ): Promise<CreateMeterDataDto> {
    try {
      const newMeter = await this.prisma.meter.create({
        data: {
          meterNumber: dto.meterNumber,
          memberName: dto.memberName,
          phone: dto.phone,
          address: dto.address,
          userId: userId,
        },
      });

      await this.clearMetersCache();

      return newMeter as CreateMeterDataDto;
    } catch (error) {
      console.error('CREATE METER ERROR:', error);
      throw error;
    }
  }

  async getMeters(dto: PaginationDto): Promise<MeterListResponse> {
    const { page = 1, limit = 10, search = '' } = dto;
    const cacheKey = RedisKeys.meters.activeList({
      page,
      limit,
      search,
      searchField: dto.searchField,
      sortBy: dto.sortBy,
      sortOrder: dto.sortOrder,
    });

    const cached = await this.redis.get<MeterListPage>(cacheKey);
    if (cached) {
      return { source: 'redis_cache', ...cached };
    }

    const result = await paginate(this.prisma.meter, dto, {
      where: { status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
    });

    await this.redis.set(cacheKey, result, CACHE_TTL.list);

    return { source: 'database', ...result };
  }

  async getMeter(id: number) {
    const cacheKey = RedisKeys.meters.byId(id);
    const cached = await this.redis.get<MeterDetail>(cacheKey);
    if (cached) {
      return cached;
    }

    const meter = await this.prisma.meter.findUnique({
      where: { id: id },
      include: {
        readings: true,
        bills: true,
      },
    });

    if (meter) {
      await this.redis.set(cacheKey, meter, CACHE_TTL.entity);
    }

    return meter;
  }

  async updateMeter(id: number, updateMeterDto: UpdateMeterDto) {
    const updatedMeter = await this.prisma.meter.update({
      where: { id },
      data: updateMeterDto,
    });

    await this.clearMetersCache();

    return updatedMeter;
  }

  async deleteMeter(id: number) {
    const deleteMeter = await this.prisma.meter.delete({
      where: { id: id },
    });

    if (!deleteMeter) {
      throw new NotFoundException(`Meter with ID not found`);
    }

    await this.clearMetersCache();

    return deleteMeter;
  }

  async memberLogin(dto: MemberLoginDto): Promise<CreateMeterDataDto> {
    const meter = await this.prisma.meter.findFirst({
      where: {
        meterNumber: dto.meterNumber,
        phone: dto.phone,
      },
    });

    if (!meter) {
      throw new NotFoundException(`Meter with ID not found`);
    }

    return meter as CreateMeterDataDto;
  }

  async importMetersFromExcel(
    fileBuffer: Buffer,
    loggedInUserId?: number,
  ): Promise<MeterImportResponseDto> {
    if (!fileBuffer) {
      throw new BadRequestException('Excel file upload needed');
    }

    try {
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

      if (!rawRows || rawRows.length === 0) {
        throw new BadRequestException('Excel File data not found');
      }

      const metersToInsert: any[] = [];

      for (const row of rawRows as any[]) {
        const parsedUserId = Number(row.userId);
        let targetUserId: number;

        let user = !isNaN(parsedUserId)
          ? await this.prisma.user.findUnique({ where: { id: parsedUserId } })
          : null;

        if (!user) {
          // The meter is identified by its number and phone, not by a login.
          // A random password keeps the row usable for the foreign key
          // without handing anyone a known credential.
          user = await this.prisma.user.create({
            data: {
              name: String(row.memberName || 'New User').trim(),
              email: row.phone
                ? `${row.phone}@meter.com`
                : `user_${Date.now()}@meter.com`,
              password: await bcrypt.hash(uuidv4(), 10),
            },
          });
        }

        targetUserId = user.id;

        metersToInsert.push({
          meterNumber: String(row.meterNumber || '').trim(),
          memberName: String(row.memberName || '').trim(),
          phone: row.phone ? String(row.phone).trim() : null,
          address: row.address ? String(row.address).trim() : null,
          status: row.status
            ? (String(row.status).toUpperCase() as any)
            : 'ACTIVE',
          role: row.role ? (String(row.role).toUpperCase() as any) : 'MEMBER',
          userId: targetUserId,
        });
      }

      const result = await this.prisma.meter.createMany({
        data: metersToInsert,
        skipDuplicates: true,
      });

      // The list endpoint is cached in Redis; without this the imported
      // meters stay invisible until the cache expires.
      await this.clearMetersCache();

      return {
        insertedCount: result.count,
      };
    } catch (error) {
      console.error('❌ EXCEL IMPORT ERROR:', error);
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(
        `Import Not successs: ${error?.message || 'Unknown error'}`,
      );
    }
  }

  async exportMetersToExcel(): Promise<Buffer> {
    const meters = await this.prisma.meter.findMany({
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const exportData = meters.map((meter) => ({
      ID: meter.id,
      'Meter Number': meter.meterNumber,
      'Member Name': meter.memberName,
      Phone: meter.phone || '',
      Address: meter.address || '',
      Status: meter.status,
      Role: meter.role,
      'User ID': meter.userId,
      'User Name': meter.user?.name || '',
      'Created At': meter.createdAt.toISOString().split('T')[0],
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);

    worksheet['!cols'] = [
      { wch: 8 },
      { wch: 15 },
      { wch: 20 },
      { wch: 15 },
      { wch: 30 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 20 },
      { wch: 15 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Meters');

    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }
}
