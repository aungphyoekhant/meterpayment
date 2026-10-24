import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { PaymentsService } from './payments.service';
import { S3Service } from '../s3/s3.service';
import { NotificationService } from '../notification/notification.service';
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
  let billFindUnique: jest.Mock;
  let paymentFindUnique: jest.Mock;
  let paymentCreate: jest.Mock;
  let paymentUpdate: jest.Mock;
  let billUpdate: jest.Mock;

  const bill = {
    id: 1,
    meterId: 7,
    amount: { toNumber: () => 100 },
    status: 'UNPAID',
    payments: [] as unknown[],
  };

  beforeEach(async () => {
    billFindUnique = jest.fn().mockResolvedValue(bill);
    paymentFindUnique = jest.fn();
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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        {
          provide: PrismaService,
          useValue: {
            bill: { findUnique: billFindUnique, update: billUpdate },
            payment: {
              findUnique: paymentFindUnique,
              create: paymentCreate,
              update: paymentUpdate,
            },
            $transaction: jest
              .fn()
              .mockImplementation((ops: Promise<unknown>[]) =>
                Promise.all(ops),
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
    };
    const file = { originalname: 'r.png' } as Express.Multer.File;

    it('rejects a bill that does not exist', async () => {
      billFindUnique.mockResolvedValue(null);

      await expect(service.createPayment(dto, file)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rejects a bill that already has a live payment', async () => {
      billFindUnique.mockResolvedValue({
        ...bill,
        payments: [{ id: 5, status: 'APPROVED' }],
      });

      await expect(service.createPayment(dto, file)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('accepts a bill whose only payment was rejected', async () => {
      billFindUnique.mockResolvedValue({
        ...bill,
        payments: [{ id: 5, status: 'REJECTED' }],
      });
      paymentCreate.mockResolvedValue({ id: 9 });

      await expect(service.createPayment(dto, file)).resolves.toBeDefined();
      expect(paymentCreate).toHaveBeenCalled();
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
      billFindUnique.mockResolvedValue(null);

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
      paymentFindUnique.mockResolvedValue({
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
      paymentFindUnique.mockResolvedValue(null);

      await expect(service.approvePayment(5)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
