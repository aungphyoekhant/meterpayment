import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { PaymentsService } from './payments.service';
import { S3Service } from '../s3/s3.service';
import { NotificationService } from '../notification/notification.service';
import {
  CreditInput,
  MeterAccountService,
} from '../meter-account/meter-account.service';
import { RedisService } from 'src/modules/redis/redis.service';
import { RateLimiterService } from 'src/modules/redis/rate-limiter.service';

// @nestjs/config v12 is ESM-only; Jest's registry cannot load it.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

jest.mock('uuid', () => ({ v4: () => 'test-uuid' }));

describe('PaymentsService counter payments', () => {
  let service: PaymentsService;
  let acquireLock: jest.Mock;
  let releaseLock: jest.Mock;
  let createNotification: jest.Mock;
  let openAccount: jest.Mock;
  let credit: jest.Mock<
    Promise<unknown>,
    [Prisma.TransactionClient, CreditInput]
  >;
  let prisma: {
    meter: { findFirst: jest.Mock };
    bill: { findFirst: jest.Mock; update: jest.Mock };
    payment: {
      findUnique: jest.Mock;
      create: jest.Mock<unknown, [Prisma.PaymentCreateArgs]>;
    };
    accountLedger: { findUnique: jest.Mock };
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
  };

  const postpaidMeter = { id: 7, billingType: 'POSTPAID', status: 'ACTIVE' };
  const prepaidMeter = { id: 8, billingType: 'PREPAID', status: 'ACTIVE' };

  const bill = {
    id: 12,
    meterId: 7,
    amount: new Prisma.Decimal('3075.00'),
    status: 'UNPAID',
    payments: [] as { status: string }[],
  };

  const dto = { meterId: 7, billId: 12, idempotencyKey: 'key-1' };

  const p2002 = () =>
    new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    });

  beforeEach(async () => {
    acquireLock = jest.fn().mockResolvedValue('test-token');
    releaseLock = jest.fn().mockResolvedValue(undefined);
    createNotification = jest.fn().mockResolvedValue({});
    openAccount = jest.fn().mockResolvedValue({
      id: 3,
      meterId: 8,
      balance: '5000.00',
    });
    credit = jest
      .fn<Promise<unknown>, [Prisma.TransactionClient, CreditInput]>()
      .mockResolvedValue({
        id: 9,
        balanceAfter: new Prisma.Decimal('15000.00'),
      });

    prisma = {
      meter: { findFirst: jest.fn().mockResolvedValue(postpaidMeter) },
      bill: {
        findFirst: jest.fn().mockResolvedValue(bill),
        update: jest.fn().mockResolvedValue({ ...bill, status: 'PAID' }),
      },
      payment: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest
          .fn<unknown, [Prisma.PaymentCreateArgs]>()
          .mockImplementation(({ data }) => ({
            id: 42,
            billId: null,
            meterAccountId: null,
            ...data,
            transactionImage: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            deletedAt: null,
          })),
      },
      accountLedger: { findUnique: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(),
      $queryRaw: jest.fn(),
    };

    prisma.$transaction.mockImplementation((ops: unknown) =>
      Array.isArray(ops)
        ? Promise.all(ops)
        : (ops as (tx: unknown) => Promise<unknown>)(prisma),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: S3Service,
          useValue: { uploadFile: jest.fn(), getPresignedUrl: jest.fn() },
        },
        {
          provide: NotificationService,
          useValue: { createNotification },
        },
        {
          provide: MeterAccountService,
          useValue: { openAccount, credit },
        },
        {
          provide: RedisService,
          useValue: {
            acquireLock,
            releaseLock,
            delete: jest.fn().mockResolvedValue(undefined),
            deleteByPrefix: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: RateLimiterService,
          useValue: { consume: jest.fn() },
        },
      ],
    }).compile();

    service = module.get(PaymentsService);
  });

  describe('postpaid bill payment', () => {
    it('settles the bill in full with an approved cash payment', async () => {
      const result = await service.confirmCounterPayment(dto);

      expect(result.amount).toBe('3075.00');
      expect(result.paymentMethod).toBe('CASH');
      expect(result.status).toBe('APPROVED');
      expect(result.billId).toBe(12);
      expect(result.receiptNumber).toBe('RCPT-test-uuid');
      expect(result.balance).toBeNull();

      const paymentData = prisma.payment.create.mock.calls[0][0].data;
      expect(paymentData.idempotencyKey).toBe('key-1');
      expect(paymentData.paidAt).toBeInstanceOf(Date);
      expect(prisma.bill.update).toHaveBeenCalledWith({
        where: { id: 12 },
        data: { status: 'PAID' },
      });
      expect(createNotification).toHaveBeenCalled();
      expect(releaseLock).toHaveBeenCalled();
    });

    it('rejects a postpaid confirmation without a bill', async () => {
      await expect(
        service.confirmCounterPayment({ meterId: 7, idempotencyKey: 'key-1' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a bill that is already settled', async () => {
      prisma.bill.findFirst.mockResolvedValue({ ...bill, status: 'PAID' });

      await expect(service.confirmCounterPayment(dto)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    it('rejects a bill that already has a live payment', async () => {
      prisma.bill.findFirst.mockResolvedValue({
        ...bill,
        payments: [{ status: 'PENDING' }],
      });

      await expect(service.confirmCounterPayment(dto)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    it('allows a bill whose only payment was rejected', async () => {
      prisma.bill.findFirst.mockResolvedValue({
        ...bill,
        payments: [{ status: 'REJECTED' }],
      });

      const result = await service.confirmCounterPayment(dto);

      expect(result.status).toBe('APPROVED');
    });

    it('rejects a partial amount', async () => {
      await expect(
        service.confirmCounterPayment({ ...dto, amount: 1000 }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    it('accepts an amount equal to the full bill', async () => {
      const result = await service.confirmCounterPayment({
        ...dto,
        amount: 3075,
      });

      expect(result.amount).toBe('3075.00');
    });

    it('rejects when the bill lock is held by another request', async () => {
      acquireLock.mockResolvedValue(null);

      await expect(service.confirmCounterPayment(dto)).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    it('rejects reuse of an idempotency key for another meter', async () => {
      prisma.payment.findUnique.mockResolvedValue({
        id: 41,
        amount: new Prisma.Decimal('3075.00'),
        billId: 12,
        bill: { meterId: 99 },
        meterAccount: null,
      });

      await expect(service.confirmCounterPayment(dto)).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.payment.create).not.toHaveBeenCalled();
    });

    it('returns the first payment when the unique key races a concurrent confirm', async () => {
      const existing = {
        id: 41,
        receiptNumber: 'RCPT-first',
        amount: new Prisma.Decimal('3075.00'),
        paymentMethod: 'CASH',
        status: 'APPROVED',
        paidAt: new Date(),
        billId: 12,
        bill: { meterId: 7 },
        meterAccountId: null,
      };
      prisma.$transaction.mockRejectedValueOnce(p2002());
      prisma.payment.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existing);

      const result = await service.confirmCounterPayment(dto);

      expect(result.id).toBe(41);
      expect(releaseLock).toHaveBeenCalled();
    });
  });

  describe('prepaid recharge', () => {
    const rechargeDto = {
      meterId: 8,
      amount: 10000,
      idempotencyKey: 'key-2',
    };

    beforeEach(() => {
      prisma.meter.findFirst.mockResolvedValue(prepaidMeter);
    });

    it('creates the payment and credits the account in one transaction', async () => {
      const result = await service.confirmCounterPayment(rechargeDto);

      expect(openAccount).toHaveBeenCalledWith(8);
      expect(result.meterAccountId).toBe(3);
      expect(result.billId).toBeNull();
      expect(result.amount).toBe('10000.00');
      expect(result.balance).toBe('15000.00');

      const paymentData = prisma.payment.create.mock.calls[0][0].data;
      expect(paymentData.meterAccountId).toBe(3);
      expect(paymentData.billId).toBeUndefined();
      expect(paymentData.status).toBe('APPROVED');

      expect(credit).toHaveBeenCalledWith(
        prisma,
        expect.objectContaining({
          accountId: 3,
          idempotencyKey: 'recharge:key-2',
          paymentId: 42,
        }),
      );
      const creditedAmount = credit.mock.calls[0][1].amount;
      expect(creditedAmount.toFixed(2)).toBe('10000.00');
    });

    it('rejects a recharge without an amount', async () => {
      await expect(
        service.confirmCounterPayment({ meterId: 8, idempotencyKey: 'key-2' }),
      ).rejects.toThrow(BadRequestException);
      expect(credit).not.toHaveBeenCalled();
    });

    it('returns the original payment for a repeated idempotency key without crediting again', async () => {
      const existing = {
        id: 40,
        receiptNumber: 'RCPT-first',
        amount: new Prisma.Decimal('10000.00'),
        paymentMethod: 'CASH',
        status: 'APPROVED',
        paidAt: new Date(),
        billId: null,
        meterAccountId: 3,
        meterAccount: { meterId: 8 },
      };
      prisma.payment.findUnique.mockResolvedValue(existing);
      prisma.accountLedger.findUnique.mockResolvedValue({
        balanceAfter: new Prisma.Decimal('15000.00'),
      });

      const result = await service.confirmCounterPayment(rechargeDto);

      expect(result.id).toBe(40);
      expect(result.balance).toBe('15000.00');
      expect(credit).not.toHaveBeenCalled();
      expect(acquireLock).not.toHaveBeenCalled();
    });

    it('rejects when the account lock is held by another recharge', async () => {
      acquireLock.mockResolvedValue(null);

      await expect(service.confirmCounterPayment(rechargeDto)).rejects.toThrow(
        ConflictException,
      );
      expect(credit).not.toHaveBeenCalled();
    });
  });

  it('rejects a meter that does not exist', async () => {
    prisma.meter.findFirst.mockResolvedValue(null);

    await expect(service.confirmCounterPayment(dto)).rejects.toThrow(
      NotFoundException,
    );
  });
});
