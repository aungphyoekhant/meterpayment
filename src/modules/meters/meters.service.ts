import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { CreateMeterDto } from './dto/create-meter.dto';
import { REDIS_CLIENT } from '../../redis/redis.module';
import Redis from 'ioredis';
import { UpdateMeterDto } from './dto/update-meter.dto';
import { MemberLoginDto } from './dto/member-login.dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { CreateMeterDataDto } from './dto/create-meter-response.dto';
import { MeterImportResponseDto } from './dto/meter-import-response.dto';
import * as XLSX from 'xlsx';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class MetersService {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly prisma: PrismaService,
  ) {}

  private async clearMetersCache() {
    // The scan is awaited: the list must not be served from the cache right
    // after a meter changed.
    let cursor = '0';
    do {
      const [next, keys] = await this.redis.scan(
        cursor,
        'MATCH',
        'meters:active:*',
        'COUNT',
        100,
      );
      cursor = next;
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } while (cursor !== '0');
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

  async getMeters(dto: PaginationDto) {
    const { page = 1, limit = 10, search = '' } = dto;
    const cacheKey = `meters:active:page:${page}:limit:${limit}:search:${search}`;

    // 1. Redis Cache ကို Try-Catch နဲ့ ယူမယ် (Fail Safe)
    try {
      const cachedData = await this.redis.get(cacheKey);
      if (cachedData) {
        return { source: 'redis_cache', ...JSON.parse(cachedData) };
      }
    } catch (error) {
      // Redis ဒေါင်းနေရင် Log ပဲ ရိုက်ထားပြီး DB ဆီ ဆက်သွားမယ်
      console.error('Redis Error:', error);
    }

    // 2. Fallback to Database
    const result = await paginate(this.prisma.meter, dto, {
      where: { status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
    });

    // 3. Cache ထဲ ပြန်ထည့်တဲ့အခါမှာလည်း Try-Catch ထည့်ထားမယ်
    try {
      await this.redis.set(cacheKey, JSON.stringify(result), 'EX', 300);
    } catch (error) {
      console.error('Redis Set Error:', error);
    }

    return { source: 'database', ...result };
  }

  async getMeter(id: number) {
    const meter = await this.prisma.meter.findUnique({
      where: { id: id },
      include: {
        readings: true,
        bills: true,
      },
    });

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
