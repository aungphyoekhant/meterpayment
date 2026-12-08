import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import {
  AttendanceStatus,
  NfcCardType,
  NfcDeviceStatus,
  NfcDeviceType,
  NfcScanPurpose,
  NfcScanResult,
} from 'generated/prisma/enums';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { RedisKeys } from 'src/modules/redis/redis.keys';
import { RedisService } from 'src/modules/redis/redis.service';
import { DeviceAuthService } from '../devices/device-auth.service';
import { CardWithUser, NfcCardService } from '../nfc/nfc-card.service';
import { ScanRequestDto } from '../nfc/dto/scan-request.dto';
import {
  ATTENDANCE_LOCK_TTL_SECONDS,
  ATTENDANCE_TAP_COOLDOWN_MS,
  YANGON_OFFSET_MINUTES,
} from './attendance.constants';
import {
  AttendanceQueryDto,
  AttendanceReportQueryDto,
} from './dto/attendance-query.dto';
import {
  AttendanceReportResponseDto,
  AttendanceScanResponseDto,
  AttendanceSessionResponseDto,
} from './dto/attendance-response.dto';
import { UpdateAttendanceDto } from './dto/update-attendance.dto';

type SessionWithRelations = Prisma.AttendanceSessionGetPayload<{
  include: {
    user: { select: { id: true; name: true } };
    device: { select: { id: true; deviceCode: true } };
  };
}>;

const SESSION_INCLUDE = {
  user: { select: { id: true, name: true } },
  device: { select: { id: true, deviceCode: true } },
} as const;

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly deviceAuth: DeviceAuthService,
    private readonly cardService: NfcCardService,
  ) {}

  /**
   * One tap alternates the employee's shift: an open session is checked out,
   * otherwise a new session opens on the Yangon business date.
   */
  async scan(dto: ScanRequestDto): Promise<AttendanceScanResponseDto> {
    const device = await this.deviceAuth.verifyAssertion(dto, [
      dto.cardIdentifier,
    ]);

    if (device.deviceType !== NfcDeviceType.ATTENDANCE) {
      throw new ForbiddenException(
        `Device ${device.deviceCode} is a ${device.deviceType.toLowerCase().replace('_', ' ')} reader. Select an active ATTENDANCE device.`,
      );
    }

    let card: CardWithUser;
    try {
      card = await this.cardService.resolveActiveCard(
        dto.cardIdentifier,
        NfcCardType.EMPLOYEE,
      );
    } catch (error) {
      await this.logRejected(device.id, dto, error);
      throw error;
    }

    return this.recordAttendance(
      card,
      device.id,
      dto.requestId,
      new Date(dto.timestamp),
    );
  }

  /** Records a QR attendance scan using the same lock and replay rules as NFC. */
  async scanByQr(
    cardPublicId: string,
    deviceId: number,
    requestId: string,
  ): Promise<AttendanceScanResponseDto> {
    const device = await this.prisma.nfcDevice.findFirst({
      where: { id: deviceId, deletedAt: null },
    });
    if (!device) throw new NotFoundException('Attendance device not found');
    if (device.status !== NfcDeviceStatus.ACTIVE) {
      throw new ForbiddenException('Attendance reader is not active');
    }
    if (device.deviceType !== NfcDeviceType.ATTENDANCE) {
      throw new ForbiddenException(
        `Device ${device.deviceCode} is a ${device.deviceType.toLowerCase().replace('_', ' ')} reader. Select an active ATTENDANCE device.`,
      );
    }

    const card = await this.cardService.resolveActiveCardByPublicId(
      cardPublicId,
      NfcCardType.EMPLOYEE,
    );
    return this.recordAttendance(card, device.id, requestId, new Date());
  }

  private async recordAttendance(
    card: CardWithUser,
    deviceId: number,
    requestId: string,
    scannedAt: Date,
  ): Promise<AttendanceScanResponseDto> {
    const lockKey = RedisKeys.attendanceLock(card.userId);
    let lockToken: string | null;
    try {
      lockToken = await this.redis.acquireLock(
        lockKey,
        ATTENDANCE_LOCK_TTL_SECONDS,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Attendance service is temporarily unavailable',
      );
    }
    if (!lockToken)
      throw new ConflictException('A tap for this employee is being processed');

    try {
      const now = new Date();
      const workDate = this.businessDate(now);
      const rejectionDto = {
        requestId,
        timestamp: scannedAt.toISOString(),
      } as ScanRequestDto;
      const latest = await this.prisma.attendanceSession.findFirst({
        where: { userId: card.userId, deletedAt: null },
        orderBy: { updatedAt: 'desc' },
      });
      const lastTap = latest ? (latest.checkOutAt ?? latest.checkInAt) : null;
      if (
        lastTap &&
        now.getTime() - lastTap.getTime() < ATTENDANCE_TAP_COOLDOWN_MS
      ) {
        const error = new HttpException(
          'Duplicate tap, please wait a moment',
          HttpStatus.TOO_MANY_REQUESTS,
        );
        await this.logRejected(deviceId, rejectionDto, error);
        throw error;
      }

      const open = await this.prisma.attendanceSession.findFirst({
        where: {
          userId: card.userId,
          status: AttendanceStatus.OPEN,
          deletedAt: null,
        },
        orderBy: { checkInAt: 'desc' },
      });
      if (!open && latest?.workDate.getTime() === workDate.getTime()) {
        const error = new ConflictException(
          'Attendance is already complete for this business date',
        );
        await this.logRejected(deviceId, rejectionDto, error);
        throw error;
      }

      const sessionOp = open
        ? this.prisma.attendanceSession.update({
            where: { id: open.id },
            data: { checkOutAt: now, status: AttendanceStatus.CLOSED },
          })
        : this.prisma.attendanceSession.create({
            data: {
              userId: card.userId,
              deviceId,
              workDate,
              checkInAt: now,
              status: AttendanceStatus.OPEN,
            },
          });

      let session: {
        id: number;
        workDate: Date;
        checkInAt: Date;
        checkOutAt: Date | null;
      };
      try {
        [session] = await this.prisma.$transaction([
          sessionOp,
          this.prisma.nfcScanLog.create({
            data: {
              requestId,
              purpose: NfcScanPurpose.ATTENDANCE,
              result: NfcScanResult.SUCCESS,
              scannedAt,
              deviceId,
              cardId: card.id,
            },
          }),
          this.prisma.nfcCard.update({
            where: { id: card.id },
            data: { lastUsedAt: now },
          }),
        ]);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        )
          throw new ConflictException('Request already processed');
        throw error;
      }
      return {
        action: open ? 'CHECK_OUT' : 'CHECK_IN',
        sessionId: session.id,
        employee: { id: card.user.id, displayName: card.user.name },
        workDate: session.workDate.toISOString().slice(0, 10),
        checkInAt: session.checkInAt,
        checkOutAt: session.checkOutAt,
      };
    } finally {
      await this.redis.releaseLock(lockKey, lockToken);
    }
  }

  async listSessions(dto: AttendanceQueryDto) {
    const page = Number(dto.page) || 1;
    const limit = Number(dto.limit) || 10;
    const where: Prisma.AttendanceSessionWhereInput = {
      deletedAt: null,
      ...(dto.userId ? { userId: dto.userId } : {}),
      ...(dto.status ? { status: dto.status } : {}),
      ...(dto.workDate ? { workDate: new Date(dto.workDate) } : {}),
    };

    const [sessions, total] = await Promise.all([
      this.prisma.attendanceSession.findMany({
        where,
        include: SESSION_INCLUDE,
        orderBy: { checkInAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.attendanceSession.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: sessions.map((session) => this.toResponse(session)),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async getSession(id: number): Promise<AttendanceSessionResponseDto> {
    const session = await this.prisma.attendanceSession.findFirst({
      where: { id, deletedAt: null },
      include: SESSION_INCLUDE,
    });

    if (!session) {
      throw new NotFoundException(`Attendance session with ID ${id} not found`);
    }

    return this.toResponse(session);
  }

  async updateSession(
    id: number,
    dto: UpdateAttendanceDto,
  ): Promise<AttendanceSessionResponseDto> {
    const session = await this.prisma.attendanceSession.findFirst({
      where: { id, deletedAt: null },
    });
    if (!session) throw new NotFoundException(`Attendance session with ID ${id} not found`);

    const updated = await this.prisma.attendanceSession.update({
      where: { id },
      data: {
        status: dto.status,
        checkOutAt: dto.status === AttendanceStatus.CLOSED
          ? session.checkOutAt ?? new Date()
          : null,
      },
      include: SESSION_INCLUDE,
    });
    return this.toResponse(updated);
  }

  async deleteSession(id: number): Promise<{ id: number; deleted: true }> {
    const session = await this.prisma.attendanceSession.findFirst({
      where: { id, deletedAt: null },
    });
    if (!session) throw new NotFoundException(`Attendance session with ID ${id} not found`);
    await this.prisma.attendanceSession.update({ where: { id }, data: { deletedAt: new Date() } });
    return { id, deleted: true };
  }

  async report(
    query: AttendanceReportQueryDto,
  ): Promise<AttendanceReportResponseDto> {
    const from = new Date(query.from);
    const to = new Date(query.to);

    if (from.getTime() > to.getTime()) {
      throw new BadRequestException('from must not be after to');
    }

    const sessions = await this.prisma.attendanceSession.findMany({
      where: { workDate: { gte: from, lte: to }, deletedAt: null },
      include: SESSION_INCLUDE,
    });

    const byEmployee = new Map<
      number,
      {
        userId: number;
        employeeName: string;
        totalSessions: number;
        closedSessions: number;
        openSessions: number;
        totalMinutes: number;
      }
    >();

    for (const session of sessions) {
      let entry = byEmployee.get(session.userId);

      if (!entry) {
        entry = {
          userId: session.userId,
          employeeName: session.user.name,
          totalSessions: 0,
          closedSessions: 0,
          openSessions: 0,
          totalMinutes: 0,
        };
        byEmployee.set(session.userId, entry);
      }

      entry.totalSessions += 1;

      if (session.checkOutAt) {
        entry.closedSessions += 1;
        entry.totalMinutes += Math.round(
          (session.checkOutAt.getTime() - session.checkInAt.getTime()) / 60_000,
        );
      } else {
        entry.openSessions += 1;
      }
    }

    return {
      from: query.from,
      to: query.to,
      totalSessions: sessions.length,
      employees: [...byEmployee.values()].sort((a, b) =>
        a.employeeName.localeCompare(b.employeeName),
      ),
    };
  }

  /** The Yangon calendar date containing the instant, as a UTC-midnight Date. */
  private businessDate(now: Date): Date {
    const shifted = new Date(now.getTime() + YANGON_OFFSET_MINUTES * 60_000);
    return new Date(`${shifted.toISOString().slice(0, 10)}T00:00:00.000Z`);
  }

  private toResponse(
    session: SessionWithRelations,
  ): AttendanceSessionResponseDto {
    return {
      id: session.id,
      userId: session.userId,
      employeeName: session.user.name,
      deviceId: session.deviceId,
      deviceCode: session.device.deviceCode,
      workDate: session.workDate.toISOString().slice(0, 10),
      checkInAt: session.checkInAt,
      checkOutAt: session.checkOutAt,
      status: session.status,
    };
  }

  private async logRejected(
    deviceId: number,
    dto: ScanRequestDto,
    error: unknown,
  ): Promise<void> {
    const errorCode =
      error instanceof HttpException ? error.message : 'INTERNAL_ERROR';

    try {
      await this.prisma.nfcScanLog.create({
        data: {
          requestId: dto.requestId,
          purpose: NfcScanPurpose.ATTENDANCE,
          result: NfcScanResult.REJECTED,
          errorCode,
          scannedAt: new Date(dto.timestamp),
          deviceId,
        },
      });
    } catch (logError) {
      // A replayed rejection collides with its original log entry.
      if (!(
        logError instanceof Prisma.PrismaClientKnownRequestError &&
        logError.code === 'P2002'
      )) {
        this.logger.error(
          'Failed to record rejected attendance scan',
          logError instanceof Error ? logError.stack : String(logError),
        );
      }
    }
  }
}
