import { Test } from '@nestjs/testing';
import { Prisma, BillingType, BillStatus } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { BillsService } from './bills.service';
import { BillCronService } from './bill-cron.service';
import { MeterAccountService } from '../meter-account/meter-account.service';

jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

jest.mock('@nestjs/schedule', () => ({ Cron: () => () => undefined }));

describe('billing regressions', () => {
  const reading = {
    id: 4,
    meterId: 2,
    reading: new Prisma.Decimal(100),
    readingDate: new Date('2026-10-01'),
  };
  const dto = {
    meterId: 1,
    readingId: 4,
    unitPrice: 150,
    dueDate: new Date('2026-11-01'),
  };
  const prisma = {
    meter: { findFirst: jest.fn(), findMany: jest.fn() },
    meterReading: { findFirst: jest.fn(), findMany: jest.fn() },
    bill: { create: jest.fn(), findUnique: jest.fn(), groupBy: jest.fn() },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  };
  const chargeReading = jest.fn();
  let bills: BillsService;
  let cron: BillCronService;

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => unknown) => callback(prisma),
    );
    const module = await Test.createTestingModule({
      providers: [
        BillsService,
        BillCronService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: RedisService,
          useValue: { delete: jest.fn(), deleteByPrefix: jest.fn() },
        },
        { provide: MeterAccountService, useValue: { chargeReading } },
      ],
    }).compile();
    bills = module.get(BillsService);
    cron = module.get(BillCronService);
  });

  it('counts open bills across all pages and excludes soft-deleted bills', async () => {
    prisma.bill.groupBy.mockResolvedValue([
      { status: BillStatus.UNPAID, _count: { _all: 111 } },
      { status: BillStatus.PARTIAL, _count: { _all: 3 } },
      { status: BillStatus.OVERDUE, _count: { _all: 2 } },
      { status: BillStatus.PAID, _count: { _all: 20 } },
      { status: BillStatus.CANCELLED, _count: { _all: 1 } },
    ]);

    await expect(bills.getBillSummary()).resolves.toEqual({ total: 137, open: 116 });
    expect(prisma.bill.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: { deletedAt: null },
      _count: { _all: true },
    });
  });

  it('rejects a reading from a different meter', async () => {
    prisma.meter.findFirst.mockResolvedValue({
      billingType: BillingType.POSTPAID,
    });
    prisma.meterReading.findFirst.mockImplementation(async ({ where }) =>
      where.meterId === undefined ? reading : null,
    );
    prisma.bill.create.mockImplementation(async ({ data }) => data);

    await expect(bills.createBill(dto)).rejects.toThrow(
      'Meter reading not found',
    );
    expect(prisma.bill.create).not.toHaveBeenCalled();
  });

  it('rounds a half-cent of usage up to one cent', async () => {
    prisma.meter.findFirst.mockResolvedValue({
      billingType: BillingType.POSTPAID,
    });
    prisma.meterReading.findFirst
      .mockResolvedValueOnce({
        ...reading,
        meterId: 1,
        reading: new Prisma.Decimal('0.29'),
      })
      .mockResolvedValueOnce({ reading: new Prisma.Decimal('0.28') });
    prisma.bill.create.mockImplementation(async ({ data }) => data);

    const bill = await bills.createBill({ ...dto, unitPrice: 0.5 });
    expect(bill.data.amount).toBe(0.01);
  });

  it('bills all unprocessed postpaid readings', async () => {
    const later = { ...reading, id: 5, readingDate: new Date('2026-10-15') };
    prisma.meter.findMany.mockResolvedValue([
      { id: 2, billingType: BillingType.POSTPAID, readings: [later] },
    ]);
    prisma.meterReading.findMany.mockResolvedValue([reading, later]);
    const createBill = jest
      .spyOn(bills, 'createBill')
      .mockResolvedValue({} as never);

    await cron.handleMonthlyBillCreation();

    expect(createBill.mock.calls.map(([input]) => input.readingId)).toEqual([
      4, 5,
    ]);
  });

  it('charges every unprocessed prepaid reading in order', async () => {
    const later = { ...reading, id: 5, readingDate: new Date('2026-10-15') };
    prisma.meter.findMany.mockResolvedValue([
      { id: 2, billingType: BillingType.PREPAID, readings: [later] },
    ]);
    prisma.meterReading.findMany.mockResolvedValue([reading, later]);

    await cron.handleMonthlyBillCreation();

    expect(chargeReading.mock.calls.map(([input]) => input.readingId)).toEqual([
      4, 5,
    ]);
  });

  it('keeps automatic postpaid issuance off during review mode', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      POSTPAID_BILL_REVIEW_REQUIRED: 'true',
    });
    try {
      prisma.meter.findMany.mockResolvedValue([
        { id: 1, billingType: BillingType.POSTPAID },
        { id: 2, billingType: BillingType.PREPAID },
      ]);
      prisma.meterReading.findMany.mockResolvedValue([reading]);
      const createBill = jest.spyOn(bills, 'createBill');

      await cron.handleMonthlyBillCreation();

      expect(createBill).not.toHaveBeenCalled();
      expect(chargeReading).toHaveBeenCalledWith({
        meterId: 2,
        readingId: 4,
        unitPrice: 150,
      });
    } finally {
      env.restore();
    }
  });
});
