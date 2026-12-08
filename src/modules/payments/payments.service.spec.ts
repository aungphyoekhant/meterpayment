import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { PaymentsService } from './payments.service';
import { S3Service } from '../s3/s3.service';
import { NotificationService } from '../notification/notification.service';
import { MeterAccountService } from '../meter-account/meter-account.service';
import { RedisService } from 'src/modules/redis/redis.service';
import { RateLimiterService } from 'src/modules/redis/rate-limiter.service';

// @nestjs/config v12 is ESM-only; Jest's registry cannot load it.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

jest.mock('uuid', () => ({ v4: () => 'test-uuid' }));

describe('PaymentsService', () => {
  let service: PaymentsService;
  let acquireLock: jest.Mock;
  let releaseLock: jest.Mock;
  let consume: jest.Mock;
  let billFindFirst: jest.Mock;
  let paymentFindFirst: jest.Mock;
  let paymentCreate: jest.Mock;
  let paymentUpdate: jest.Mock;
  let billUpdate: jest.Mock;
  let paymentFindUnique: jest.Mock;

  const bill = {
    id: 1,
    meterId: 7,
    amount: { toNumber: () => 100 },
    status: 'UNPAID',
    payments: [] as unknown[],
  };

  beforeEach(async () => {
    billFindFirst = jest.fn().mockResolvedValue(bill);
    paymentFindFirst = jest.fn();
    paymentFindUnique = jest.fn().mockResolvedValue(null);
    paymentCreate = jest.fn();
    paymentUpdate = jest.fn();
    billUpdate = jest.fn();
    acquireLock = jest.fn().mockResolvedValue('test-token');
    releaseLock = jest.fn().mockResolvedValue(undefined);
    consume = jest.fn().mockResolvedValue({
      allowed: true,
      limit: 5,
      remaining: 4,
      retryAfterSeconds: 60,
    });

    const prisma = {
      bill: { findFirst: billFindFirst, update: billUpdate },
      payment: {
        findFirst: paymentFindFirst,
        findUnique: paymentFindUnique,
        create: paymentCreate,
        update: paymentUpdate,
      },
      $queryRaw: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        {
          provide: PrismaService,
          useValue: {
            ...prisma,
            $transaction: jest
              .fn()
              .mockImplementation(
                (
                  operation:
                    | Promise<unknown>[]
                    | ((tx: typeof prisma) => Promise<unknown>),
                ) =>
                  Array.isArray(operation)
                    ? Promise.all(operation)
                    : operation(prisma),
              ),
          },
        },
        {
          provide: S3Service,
          useValue: {
            uploadFile: jest.fn().mockResolvedValue('payments/1.png'),
            getPresignedUrl: jest.fn().mockResolvedValue('http://file'),
          },
        },
        {
          provide: NotificationService,
          useValue: { createNotification: jest.fn() },
        },
        {
          provide: MeterAccountService,
          useValue: { openAccount: jest.fn(), credit: jest.fn() },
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
          useValue: { consume },
        },
      ],
    }).compile();

    service = module.get(PaymentsService);
  });

  describe('createPayment', () => {
    const dto = {
      billId: 1,
      paymentMethod: 'CASH' as const,
      receiptNumber: 'R-1',
      idempotencyKey: '7a6f0e6c-7d24-4e1c-b8fd-8e7d5e1a1f01',
    };
    const file = { originalname: 'r.png' } as Express.Multer.File;

    it('rejects a bill that does not exist', async () => {
      billFindFirst.mockResolvedValue(null);

      await expect(service.createPayment(dto, file)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('returns the existing payment for a repeated idempotency key', async () => {
      const existing = {
        id: 12,
        billId: 1,
        status: 'PENDING',
        paymentMethod: 'CASH',
        receiptNumber: 'R-1',
        deletedAt: null,
      };
      paymentFindUnique.mockResolvedValue(existing);

      await expect(service.createPayment(dto, file)).resolves.toBe(existing);
      expect(acquireLock).not.toHaveBeenCalled();
      expect(paymentCreate).not.toHaveBeenCalled();
    });

    it('rejects reusing an idempotency key for another bill', async () => {
      paymentFindUnique.mockResolvedValue({
        id: 12,
        billId: 99,
        status: 'PENDING',
        paymentMethod: 'CASH',
        receiptNumber: 'R-1',
        deletedAt: null,
      });

      await expect(service.createPayment(dto, file)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('rejects reusing an idempotency key with a different receipt payload', async () => {
      paymentFindUnique.mockResolvedValue({
        id: 12,
        billId: 1,
        status: 'PENDING',
        paymentMethod: 'CASH',
        receiptNumber: 'R-original',
        deletedAt: null,
      });

      await expect(
        service.createPayment({ ...dto, receiptNumber: 'R-replayed' }, file),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects a bill that already has a live payment', async () => {
      billFindFirst.mockResolvedValue({
        ...bill,
        payments: [{ id: 5, status: 'APPROVED' }],
      });

      await expect(service.createPayment(dto, file)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('accepts a bill whose only payment was rejected', async () => {
      billFindFirst.mockResolvedValue({
        ...bill,
        payments: [{ id: 5, status: 'REJECTED' }],
      });
      paymentCreate.mockResolvedValue({ id: 9 });

      await expect(service.createPayment(dto, file)).resolves.toBeDefined();
      expect(paymentCreate).toHaveBeenCalled();
    });

    it('rejects a receipt if the bill is settled during its upload', async () => {
      billFindFirst
        .mockResolvedValueOnce(bill)
        .mockResolvedValueOnce({ ...bill, status: 'PAID' });

      await expect(service.createPayment(dto, file)).rejects.toThrow(
        'This bill is already settled',
      );
      expect(paymentCreate).not.toHaveBeenCalled();
    });

    it('rejects a payment without a receipt image', async () => {
      await expect(
        service.createPayment(dto, undefined as unknown as Express.Multer.File),
      ).rejects.toThrow();
    });

    it('rejects a second request while the bill lock is held', async () => {
      acquireLock.mockResolvedValue(null);

      await expect(service.createPayment(dto, file)).rejects.toThrow(
        'already has a payment in progress',
      );
      expect(paymentCreate).not.toHaveBeenCalled();
    });

    it('rejects once the bill exceeds its attempt budget', async () => {
      consume.mockResolvedValue({
        allowed: false,
        limit: 5,
        remaining: 0,
        retryAfterSeconds: 42,
      });

      await expect(service.createPayment(dto, file)).rejects.toMatchObject({
        status: 429,
      });
      expect(acquireLock).not.toHaveBeenCalled();
    });

    it('releases the lock when the bill check fails', async () => {
      billFindFirst.mockResolvedValue(null);

      await expect(service.createPayment(dto, file)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(releaseLock).toHaveBeenCalledWith(
        expect.any(String),
        'test-token',
      );
    });
  });

  describe('approvePayment', () => {
    it('rejects an already approved payment', async () => {
      paymentFindFirst.mockResolvedValue({
        id: 5,
        status: 'APPROVED',
        amount: 100,
        bill: { id: 1, meterId: 7, amount: 100 },
      });

      await expect(service.approvePayment(5)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects a payment that does not exist', async () => {
      paymentFindFirst.mockResolvedValue(null);

      await expect(service.approvePayment(5)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
