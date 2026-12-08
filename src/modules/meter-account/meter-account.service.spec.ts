import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { MeterAccountService } from './meter-account.service';

describe('MeterAccountService', () => {
  let service: MeterAccountService;
  let createNotification: jest.Mock;
  let prisma: {
    meter: { findFirst: jest.Mock };
    meterReading: { findFirst: jest.Mock };
    meterAccount: {
      findFirst: jest.Mock;
      upsert: jest.Mock;
      update: jest.Mock;
    };
    accountLedger: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock<unknown, [Prisma.AccountLedgerCreateArgs]>;
    };
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
  };

  const prepaidMeter = {
    id: 7,
    meterNumber: 'M-007',
    billingType: 'PREPAID',
  };

  const reading = {
    id: 45,
    meterId: 7,
    reading: new Prisma.Decimal('120.500'),
    readingDate: new Date('2026-11-01T00:00:00Z'),
  };

  beforeEach(async () => {
    createNotification = jest.fn().mockResolvedValue({});

    prisma = {
      meter: { findFirst: jest.fn().mockResolvedValue(prepaidMeter) },
      meterReading: { findFirst: jest.fn() },
      meterAccount: {
        findFirst: jest.fn(),
        upsert: jest.fn().mockResolvedValue({
          id: 3,
          meterId: 7,
          balance: new Prisma.Decimal('5000.00'),
        }),
        update: jest.fn().mockResolvedValue({
          id: 3,
          balance: new Prisma.Decimal('1925.00'),
        }),
      },
      accountLedger: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest
          .fn<unknown, [Prisma.AccountLedgerCreateArgs]>()
          .mockImplementation(({ data }) => ({
            id: 9,
            ...data,
            createdAt: new Date(),
          })),
      },
      $transaction: jest.fn(),
      $queryRaw: jest.fn(),
    };

    prisma.$transaction.mockImplementation(
      (fn: (tx: unknown) => Promise<unknown>) => fn(prisma),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MeterAccountService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: NotificationService,
          useValue: { createNotification },
        },
      ],
    }).compile();

    service = module.get(MeterAccountService);
  });

  describe('openAccount', () => {
    it('rejects a meter that does not exist', async () => {
      prisma.meter.findFirst.mockResolvedValue(null);

      await expect(service.openAccount(99)).rejects.toThrow(NotFoundException);
    });

    it('rejects a postpaid meter', async () => {
      prisma.meter.findFirst.mockResolvedValue({
        ...prepaidMeter,
        billingType: 'POSTPAID',
      });

      await expect(service.openAccount(7)).rejects.toThrow(BadRequestException);
      expect(prisma.meterAccount.upsert).not.toHaveBeenCalled();
    });

    it('opens a prepaid account and reports the balance as a string', async () => {
      const account = await service.openAccount(7);

      expect(prisma.meterAccount.upsert).toHaveBeenCalledWith({
        where: { meterId: 7 },
        create: { meterId: 7 },
        update: {},
      });
      expect(account).toEqual({ id: 3, meterId: 7, balance: '5000.00' });
    });
  });

  describe('getAccount', () => {
    it('rejects a meter without an account', async () => {
      prisma.meterAccount.findFirst.mockResolvedValue(null);

      await expect(service.getAccount(7)).rejects.toThrow(NotFoundException);
    });
  });

  describe('credit', () => {
    it('increments the balance and records a CREDIT entry', async () => {
      prisma.meterAccount.update.mockResolvedValue({
        id: 3,
        balance: new Prisma.Decimal('6500.00'),
      });

      const entry = await service.credit(prisma as never, {
        accountId: 3,
        amount: new Prisma.Decimal('1500.00'),
        idempotencyKey: 'recharge:key-1',
        paymentId: 42,
      });

      expect(prisma.meterAccount.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: { balance: { increment: new Prisma.Decimal('1500.00') } },
      });
      expect(entry.entryType).toBe('CREDIT');
      expect(entry.balanceAfter.toFixed(2)).toBe('6500.00');
      expect(entry.paymentId).toBe(42);
    });

    it('returns the first entry for a repeated idempotency key', async () => {
      const existing = { id: 9, idempotencyKey: 'recharge:key-1' };
      prisma.accountLedger.findUnique.mockResolvedValue(existing);

      const entry = await service.credit(prisma as never, {
        accountId: 3,
        amount: new Prisma.Decimal('1500.00'),
        idempotencyKey: 'recharge:key-1',
      });

      expect(entry).toBe(existing);
      expect(prisma.meterAccount.update).not.toHaveBeenCalled();
      expect(prisma.accountLedger.create).not.toHaveBeenCalled();
    });
  });

  describe('chargeReading', () => {
    beforeEach(() => {
      prisma.meterReading.findFirst
        .mockResolvedValueOnce(reading)
        .mockResolvedValueOnce({ reading: new Prisma.Decimal('100.000') });
    });

    it('rejects a decreasing reading before changing the balance', async () => {
      prisma.meterReading.findFirst
        .mockReset()
        .mockResolvedValueOnce(reading)
        .mockResolvedValueOnce({ reading: new Prisma.Decimal('130') });

      await expect(
        service.chargeReading({ meterId: 7, readingId: 45, unitPrice: 150 }),
      ).rejects.toThrow('Meter reading is lower than the previous reading');
      expect(prisma.meterAccount.update).not.toHaveBeenCalled();
    });

    it('debits usage computed with decimal math', async () => {
      const entry = await service.chargeReading({
        meterId: 7,
        readingId: 45,
        unitPrice: 150,
      });

      expect(prisma.meterAccount.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: { balance: { decrement: new Prisma.Decimal('3075.00') } },
      });

      expect(prisma.accountLedger.create).toHaveBeenCalledWith({
        data: {
          accountId: 3,
          entryType: 'DEBIT',
          amount: new Prisma.Decimal('3075.00'),
          balanceAfter: new Prisma.Decimal('1925.00'),
          idempotencyKey: 'reading:45',
          readingId: 45,
          note: 'Usage 20.500 units @ 150',
        },
      });
      expect(entry.readingId).toBe(45);
      expect(createNotification).not.toHaveBeenCalled();
    });

    it('treats the first reading as usage from zero', async () => {
      prisma.meterReading.findFirst.mockReset();
      prisma.meterReading.findFirst
        .mockResolvedValueOnce(reading)
        .mockResolvedValueOnce(null);

      await service.chargeReading({
        meterId: 7,
        readingId: 45,
        unitPrice: 150,
      });

      expect(prisma.meterAccount.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: { balance: { decrement: new Prisma.Decimal('18075.00') } },
      });
    });

    it('records the debit even when the balance goes negative and notifies the member', async () => {
      prisma.meterAccount.update.mockResolvedValue({
        id: 3,
        balance: new Prisma.Decimal('-75.00'),
      });

      const entry = await service.chargeReading({
        meterId: 7,
        readingId: 45,
        unitPrice: 150,
      });

      expect(entry.balanceAfter.toFixed(2)).toBe('-75.00');
      expect(prisma.accountLedger.create).toHaveBeenCalled();
      expect(createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ meterId: 7 }),
      );
    });

    it('skips a reading that was already charged', async () => {
      const existing = { id: 9, readingId: 45 };
      prisma.accountLedger.findUnique.mockResolvedValue(existing);

      const entry = await service.chargeReading({
        meterId: 7,
        readingId: 45,
        unitPrice: 150,
      });

      expect(entry).toBe(existing);
      expect(prisma.meterAccount.update).not.toHaveBeenCalled();
      expect(createNotification).not.toHaveBeenCalled();
    });

    it('rejects a postpaid meter', async () => {
      prisma.meter.findFirst.mockResolvedValue({
        ...prepaidMeter,
        billingType: 'POSTPAID',
      });

      await expect(
        service.chargeReading({ meterId: 7, readingId: 45, unitPrice: 150 }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.meterAccount.update).not.toHaveBeenCalled();
    });

    it('rejects a reading from another meter', async () => {
      prisma.meterReading.findFirst.mockReset();
      prisma.meterReading.findFirst.mockResolvedValue({
        ...reading,
        meterId: 8,
      });

      await expect(
        service.chargeReading({ meterId: 7, readingId: 45, unitPrice: 150 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('returns the winning entry when a concurrent charge hits the unique constraint', async () => {
      const existing = { id: 9, readingId: 45 };
      prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
      prisma.accountLedger.findUnique.mockResolvedValue(existing);

      const entry = await service.chargeReading({
        meterId: 7,
        readingId: 45,
        unitPrice: 150,
      });

      expect(entry).toBe(existing);
    });
  });

  describe('getLedger', () => {
    it('rejects a meter without an account', async () => {
      prisma.meterAccount.findFirst.mockResolvedValue(null);

      await expect(service.getLedger(7, new PaginationDto())).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns entries with string amounts and page metadata', async () => {
      prisma.meterAccount.findFirst.mockResolvedValue({ id: 3, meterId: 7 });
      prisma.accountLedger.findMany.mockResolvedValue([
        {
          id: 9,
          accountId: 3,
          entryType: 'DEBIT',
          amount: new Prisma.Decimal('3075.00'),
          balanceAfter: new Prisma.Decimal('1925.00'),
          paymentId: null,
          readingId: 45,
          note: 'Usage 20.500 units @ 150',
          createdAt: new Date('2026-11-01T00:00:00Z'),
        },
      ]);
      prisma.accountLedger.count.mockResolvedValue(1);

      const page = await service.getLedger(7, new PaginationDto());

      expect(page.data[0].amount).toBe('3075.00');
      expect(page.data[0].balanceAfter).toBe('1925.00');
      expect(page.meta.total).toBe(1);
      expect(page.meta.hasNextPage).toBe(false);
    });
  });
});
