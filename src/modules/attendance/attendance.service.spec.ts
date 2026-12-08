import { AttendanceQueryDto } from './dto/attendance-query.dto';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { RedisService } from 'src/modules/redis/redis.service';
import { DeviceAuthService } from '../devices/device-auth.service';
import { NfcCardService } from '../nfc/nfc-card.service';
import { AttendanceService } from './attendance.service';

// @nestjs/config v12 is ESM-only; Jest's registry cannot load it.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

describe('AttendanceService', () => {
  let service: AttendanceService;
  let verifyAssertion: jest.Mock;
  let resolveActiveCard: jest.Mock;
  let readerFindFirst: jest.Mock;
  let acquireLock: jest.Mock;
  let releaseLock: jest.Mock;
  let sessionFindFirst: jest.Mock;
  let sessionCreate: jest.Mock<
    Promise<unknown>,
    [Prisma.AttendanceSessionCreateArgs]
  >;
  let sessionUpdate: jest.Mock<
    Promise<unknown>,
    [Prisma.AttendanceSessionUpdateArgs]
  >;
  let sessionFindMany: jest.Mock;
  let sessionCount: jest.Mock;
  let scanLogCreate: jest.Mock<Promise<unknown>, [Prisma.NfcScanLogCreateArgs]>;
  let cardUpdate: jest.Mock;
  let transaction: jest.Mock;

  const attendanceDevice = {
    id: 2,
    deviceCode: 'GATE-01',
    deviceType: 'ATTENDANCE',
    status: 'ACTIVE',
  };

  const card = {
    id: 1,
    userId: 5,
    user: { id: 5, name: 'Ma Ma' },
  };

  const dto = {
    deviceCode: 'GATE-01',
    requestId: 'req-1',
    timestamp: '2026-11-10T02:30:00.000Z',
    signature: 'sig',
    cardIdentifier: 'CARD-1',
  };

  const openSession = {
    id: 10,
    userId: 5,
    deviceId: 2,
    workDate: new Date('2026-11-10T00:00:00.000Z'),
    checkInAt: new Date('2026-11-10T02:30:00.000Z'),
    checkOutAt: null,
    status: 'OPEN',
  };

  beforeEach(async () => {
    verifyAssertion = jest.fn().mockResolvedValue(attendanceDevice);
    resolveActiveCard = jest.fn().mockResolvedValue(card);
    readerFindFirst = jest.fn().mockResolvedValue(attendanceDevice);
    acquireLock = jest.fn().mockResolvedValue('test-token');
    releaseLock = jest.fn().mockResolvedValue(undefined);
    sessionFindFirst = jest.fn().mockResolvedValue(null);
    sessionCreate = jest
      .fn<Promise<unknown>, [Prisma.AttendanceSessionCreateArgs]>()
      .mockImplementation(({ data }) =>
        Promise.resolve({
          id: 10,
          checkOutAt: null,
          ...data,
        }),
      );
    sessionUpdate = jest
      .fn<Promise<unknown>, [Prisma.AttendanceSessionUpdateArgs]>()
      .mockResolvedValue({
        ...openSession,
        checkOutAt: new Date(),
        status: 'CLOSED',
      });
    sessionFindMany = jest.fn().mockResolvedValue([]);
    sessionCount = jest.fn().mockResolvedValue(0);
    scanLogCreate = jest
      .fn<Promise<unknown>, [Prisma.NfcScanLogCreateArgs]>()
      .mockResolvedValue({ id: 1 });
    cardUpdate = jest.fn().mockResolvedValue({ id: 1 });
    transaction = jest
      .fn()
      .mockImplementation((ops: Promise<unknown>[]) => Promise.all(ops));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceService,
        {
          provide: PrismaService,
          useValue: {
            nfcDevice: { findFirst: readerFindFirst },
            attendanceSession: {
              findFirst: sessionFindFirst,
              create: sessionCreate,
              update: sessionUpdate,
              findMany: sessionFindMany,
              count: sessionCount,
            },
            nfcScanLog: { create: scanLogCreate },
            nfcCard: { update: cardUpdate },
            $transaction: transaction,
          },
        },
        {
          provide: RedisService,
          useValue: { acquireLock, releaseLock },
        },
        {
          provide: DeviceAuthService,
          useValue: { verifyAssertion },
        },
        {
          provide: NfcCardService,
          useValue: { resolveActiveCard, resolveActiveCardByPublicId: resolveActiveCard },
        },
      ],
    }).compile();

    service = module.get(AttendanceService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('QR scan', () => {
    it('rejects an inactive attendance reader without recording a session', async () => {
      readerFindFirst.mockResolvedValue({ ...attendanceDevice, status: 'INACTIVE' });
      await expect(service.scanByQr('card-public-id', 2, 'request-id')).rejects.toBeInstanceOf(ForbiddenException);
      expect(resolveActiveCard).not.toHaveBeenCalled();
      expect(sessionCreate).not.toHaveBeenCalled();
    });

    it('records check-in and check-out through the same session flow', async () => {
      const checkIn = await service.scanByQr('card-public-id', 2, 'request-in');
      const earlier = { ...openSession, checkInAt: new Date(Date.now() - 120_000) };
      sessionFindFirst.mockResolvedValueOnce(earlier).mockResolvedValueOnce(earlier);
      const checkOut = await service.scanByQr('card-public-id', 2, 'request-out');
      expect(checkIn.action).toBe('CHECK_IN');
      expect(checkOut.action).toBe('CHECK_OUT');
      expect(checkOut.sessionId).toBe(checkIn.sessionId);
    });
  });

  describe('scan', () => {
    it('opens a session on the first tap and logs the scan', async () => {
      const result = await service.scan(dto);

      expect(result.action).toBe('CHECK_IN');
      expect(result.employee).toEqual({ id: 5, displayName: 'Ma Ma' });
      expect(result.checkOutAt).toBeNull();
      expect(resolveActiveCard).toHaveBeenCalledWith('CARD-1', 'EMPLOYEE');
      expect(sessionCreate).toHaveBeenCalledTimes(1);
      expect(sessionCreate.mock.calls[0][0].data).toMatchObject({
        userId: 5,
        deviceId: 2,
        status: 'OPEN',
      });
      expect(scanLogCreate).toHaveBeenCalledTimes(1);
      expect(scanLogCreate.mock.calls[0][0].data).toMatchObject({
        purpose: 'ATTENDANCE',
        result: 'SUCCESS',
      });
      expect(releaseLock).toHaveBeenCalled();
    });

    it('closes the open session on the next tap', async () => {
      const oldTap = new Date(Date.now() - 4 * 60 * 60 * 1000);
      sessionFindFirst
        .mockResolvedValueOnce({
          ...openSession,
          checkInAt: oldTap,
          checkOutAt: null,
        })
        .mockResolvedValueOnce(openSession);

      const result = await service.scan(dto);

      expect(result.action).toBe('CHECK_OUT');
      expect(sessionUpdate).toHaveBeenCalledTimes(1);
      expect(sessionUpdate.mock.calls[0][0]).toMatchObject({
        where: { id: 10 },
        data: { status: 'CLOSED' },
      });
      expect(sessionCreate).not.toHaveBeenCalled();
    });

    it('does not open a second shift on the same business date', async () => {
      jest.useFakeTimers({ now: new Date('2026-11-10T10:00:00Z') });
      sessionFindFirst.mockResolvedValueOnce({
        ...openSession,
        checkInAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
        checkOutAt: new Date(Date.now() - 120_000),
        status: 'CLOSED',
      });

      await expect(service.scan(dto)).rejects.toThrow(
        'Attendance is already complete for this business date',
      );
      expect(sessionCreate).not.toHaveBeenCalled();
    });

    it('rejects a duplicate tap inside the cooldown and logs the rejection', async () => {
      sessionFindFirst.mockResolvedValueOnce({
        ...openSession,
        checkInAt: new Date(Date.now() - 120_000),
        checkOutAt: new Date(Date.now() - 10_000),
      });

      await expect(service.scan(dto)).rejects.toBeInstanceOf(HttpException);
      expect(scanLogCreate).toHaveBeenCalledTimes(1);
      expect(scanLogCreate.mock.calls[0][0].data).toMatchObject({
        result: 'REJECTED',
        purpose: 'ATTENDANCE',
      });
      expect(sessionCreate).not.toHaveBeenCalled();
      expect(sessionUpdate).not.toHaveBeenCalled();
      expect(releaseLock).toHaveBeenCalled();
    });

    it('rejects a device that is not an attendance reader', async () => {
      verifyAssertion.mockResolvedValue({
        ...attendanceDevice,
        deviceType: 'PAYMENT_COUNTER',
      });

      await expect(service.scan(dto)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(resolveActiveCard).not.toHaveBeenCalled();
    });

    it('logs and rethrows a card rejection', async () => {
      resolveActiveCard.mockRejectedValue(
        new BadRequestException('Card is blocked'),
      );

      await expect(service.scan(dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(scanLogCreate).toHaveBeenCalledTimes(1);
      expect(scanLogCreate.mock.calls[0][0].data).toMatchObject({
        result: 'REJECTED',
        errorCode: 'Card is blocked',
      });
      expect(releaseLock).not.toHaveBeenCalled();
    });

    it('rejects a replayed request', async () => {
      transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint', {
          code: 'P2002',
          clientVersion: '7.9.1',
        }),
      );

      await expect(service.scan(dto)).rejects.toBeInstanceOf(ConflictException);
      expect(releaseLock).toHaveBeenCalled();
    });

    it('rejects a tap while another tap for the employee holds the lock', async () => {
      acquireLock.mockResolvedValue(null);

      await expect(service.scan(dto)).rejects.toBeInstanceOf(ConflictException);
      expect(sessionCreate).not.toHaveBeenCalled();
    });

    it('keeps the business date on the Yangon side of midnight', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-10T17:29:00.000Z'));

      const result = await service.scan(dto);

      expect(result.workDate).toBe('2026-11-10');
    });

    it('rolls the business date forward after Yangon midnight', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-10T17:31:00.000Z'));

      const result = await service.scan(dto);

      expect(result.workDate).toBe('2026-11-11');
    });
  });

  describe('getSession', () => {
    it('rejects a session that does not exist', async () => {
      sessionFindFirst.mockResolvedValue(null);

      await expect(service.getSession(99)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('listSessions', () => {
    it('maps sessions to employee and device names', async () => {
      sessionFindMany.mockResolvedValue([
        {
          ...openSession,
          user: { id: 5, name: 'Ma Ma' },
          device: { id: 2, deviceCode: 'GATE-01' },
        },
      ]);
      sessionCount.mockResolvedValue(1);

      const page = await service.listSessions(new AttendanceQueryDto());

      expect(page.data[0]).toMatchObject({
        employeeName: 'Ma Ma',
        deviceCode: 'GATE-01',
        workDate: '2026-11-10',
      });
      expect(page.meta.total).toBe(1);
    });
  });

  describe('report', () => {
    it('rejects an inverted date range', async () => {
      await expect(
        service.report({ from: '2026-11-30', to: '2026-11-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('totals sessions and minutes per employee', async () => {
      sessionFindMany.mockResolvedValue([
        {
          ...openSession,
          checkOutAt: new Date('2026-11-10T04:00:00.000Z'),
          status: 'CLOSED',
          user: { id: 5, name: 'Ma Ma' },
          device: { id: 2, deviceCode: 'GATE-01' },
        },
        {
          ...openSession,
          id: 11,
          user: { id: 5, name: 'Ma Ma' },
          device: { id: 2, deviceCode: 'GATE-01' },
        },
      ]);

      const report = await service.report({
        from: '2026-11-01',
        to: '2026-11-30',
      });

      expect(report.totalSessions).toBe(2);
      expect(report.employees).toEqual([
        {
          userId: 5,
          employeeName: 'Ma Ma',
          totalSessions: 2,
          closedSessions: 1,
          openSessions: 1,
          totalMinutes: 90,
        },
      ]);
    });
  });
});
