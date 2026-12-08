import {
  Injectable,
  NotFoundException,
  BadRequestException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import {
  BillingType,
  MeterStatus,
  NfcCardStatus,
  NfcCardType,
  Role,
  UserStatus,
} from 'generated/prisma/enums';
import { RateLimiterService } from '../redis/rate-limiter.service';
import { MemberLoginResponseDto } from './dto/member-login-response.dto';
import { Prisma } from 'generated/prisma/client';
import { CACHE_TTL } from 'src/modules/redis/redis.constants';
import { RedisKeys } from 'src/modules/redis/redis.keys';
import { RedisService } from 'src/modules/redis/redis.service';
import { CreateMeterDto } from './dto/create-meter.dto';
import { UpdateMeterDto } from './dto/update-meter.dto';
import { MemberLoginDto } from './dto/member-login.dto';
import { CardMemberLoginDto } from './dto/card-member-login.dto';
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
    private readonly jwt: JwtService,
    private readonly rateLimiter: RateLimiterService,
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
          billingType: dto.billingType ?? BillingType.POSTPAID,
          userId: userId,
        },
      });

      await this.clearMetersCache();

      return newMeter;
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
    const meter = await this.getMeterDetail(id);
    if (!meter) return null;
    const nfcCards = await this.prisma.nfcCard.findMany({
      where: { meterId: id, cardType: NfcCardType.CUSTOMER, deletedAt: null },
      select: { id: true, cardIdentifier: true, status: true },
      orderBy: { createdAt: 'desc' },
    });
    return { ...meter, nfcCards };
  }

  private async getMeterDetail(id: number) {
    const cacheKey = RedisKeys.meters.byId(id);
    const cached = await this.redis.get<MeterDetail>(cacheKey);
    if (cached) {
      // Older cache entries included the full user record.
      const { user: _user, ...meter } = cached as MeterDetail & { user?: unknown };
      return meter;
    }

    const meter = await this.prisma.meter.findFirst({
      where: { id: id, deletedAt: null },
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

  getMemberMeter(id: number) {
    return this.prisma.meter.findFirst({
      where: { id, deletedAt: null, status: MeterStatus.ACTIVE },
    });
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
    const deleteMeter = await this.prisma.meter.update({
      where: { id: id },
      data: { deletedAt: new Date() },
    });

    if (!deleteMeter) {
      throw new NotFoundException(`Meter with ID not found`);
    }

    await this.clearMetersCache();

    return deleteMeter;
  }

  async memberLogin(
    dto: MemberLoginDto,
    ip: string,
  ): Promise<MemberLoginResponseDto> {
    const rate = await this.rateLimiter.consume('member-login', ip, 20, 60);
    if (!rate.allowed) {
      throw new HttpException(
        'Too many login attempts',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const meter = await this.prisma.meter.findFirst({
      where: {
        meterNumber: dto.meterNumber,
        phone: dto.phone,
        status: MeterStatus.ACTIVE,
        deletedAt: null,
      },
    });

    if (!meter) {
      throw new NotFoundException(`Meter with ID not found`);
    }

    const accessToken = await this.jwt.signAsync(
      { sub: meter.id, role: Role.MEMBER, meterId: meter.id },
      { expiresIn: '1d' },
    );
    return { ...meter, accessToken };
  }

  async memberCardLogin(
    dto: CardMemberLoginDto,
    ip: string,
    meterId?: number,
  ): Promise<MemberLoginResponseDto> {
    const rate = await this.rateLimiter.consume('member-card-login', ip, 10, 60);
    if (!rate.allowed) {
      throw new HttpException('Too many login attempts', HttpStatus.TOO_MANY_REQUESTS);
    }

    const card = await this.prisma.nfcCard.findFirst({
      where: {
        cardIdentifier: dto.cardIdentifier.trim(),
        cardType: NfcCardType.CUSTOMER,
        status: NfcCardStatus.ACTIVE,
        deletedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        meter: { deletedAt: null, status: MeterStatus.ACTIVE },
        user: {
          email: dto.email.trim(),
          role: Role.MEMBER,
          status: UserStatus.ACTIVE,
          deletedAt: null,
        },
      },
      select: {
        id: true,
        userId: true,
        meter: true,
        user: { select: { password: true } },
      },
    });
    // Compare with a bcrypt hash even when no matching card/account exists.
    const passwordHash = card?.user.password ?? '$2b$10$sv7EBYL/w7FrUp5Z256viOhm3Qsj2mF3lL5EjJASuQLV6HojFihT2';
    const matches = await bcrypt.compare(dto.password, passwordHash);
    if (!card?.meter || !matches || Buffer.byteLength(dto.password) > 72) {
      const message = 'Check your card ID, email, and password, or ask the office to verify your meter link.';
      if (meterId !== undefined) throw new BadRequestException(message);
      throw new UnauthorizedException(message);
    }
    if (meterId !== undefined && card.meter.id !== meterId) {
      throw new BadRequestException('This NFC card is linked to a different meter. Ask the office to check the card assignment.');
    }

    const accessToken = await this.jwt.signAsync(
      { sub: card.userId, role: Role.MEMBER, meterId: card.meter.id, cardId: card.id },
      { expiresIn: '1d' },
    );
    return { ...card.meter, accessToken, canPayWithNfcWallet: true };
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
          ? await this.prisma.user.findFirst({
              where: { id: parsedUserId, deletedAt: null },
            })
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
      where: { deletedAt: null },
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
