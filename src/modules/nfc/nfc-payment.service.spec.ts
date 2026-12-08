import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from 'generated/prisma/client';
import {
  CardLedgerEntryType,
  NfcDeviceType,
  NfcPaymentServiceType,
  NfcPaymentStatus,
} from 'generated/prisma/enums';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { DeviceAuthService } from '../devices/device-auth.service';
import { MeterAccountService } from '../meter-account/meter-account.service';
import { NotificationService } from '../notification/notification.service';
import { RedisService } from '../redis/redis.service';
import { NfcCardService } from './nfc-card.service';
import { NfcPaymentService } from './nfc-payment.service';

describe('NfcPaymentService', () => {
  let service: NfcPaymentService;
  let transactionCreate: jest.Mock;
  let transactionFindUnique: jest.Mock;
  let transactionFindFirst: jest.Mock;
  let cardFindFirst: jest.Mock;
  let cardWalletUpsert: jest.Mock;
  let courseEnrollmentFindFirst: jest.Mock;
  let ledgerCreate: jest.Mock;
  let walletUpdate: jest.Mock;
  let walletLockedBalance: Prisma.Decimal;
  let redisGet: jest.Mock;
  let redisAcquireLock: jest.Mock;
  let resolveCard: jest.Mock;
  let billFindFirst: jest.Mock;
  let meterFindFirst: jest.Mock;
  let currentCardFindFirst: jest.Mock;
  let billUpdate: jest.Mock;

  const card = { id: 3, userId: 5, user: { id: 5, name: 'Aung' } };
  const wallet = { id: 10, balance: new Prisma.Decimal(20000) };
  const dto = {
    deviceCode: 'PAYMENT-COUNTER-01',
    requestId: '3f6b1c2e-9d4a-4e7b-8c1f-2a5d9e0b7c34',
    timestamp: new Date().toISOString(),
    signature: 'signature',
    cardIdentifier: 'CARD-1',
    amount: 15000,
    serviceType: NfcPaymentServiceType.COURSE,
    referenceId: '42',
  };

  beforeEach(async () => {
    walletLockedBalance = new Prisma.Decimal(20000);
    transactionFindUnique = jest.fn().mockResolvedValue(null);
    transactionFindFirst = jest.fn().mockResolvedValue(null);
    cardFindFirst = jest.fn().mockResolvedValue({ cardIdentifier: 'CARD-1' });
    transactionCreate = jest
      .fn()
      .mockImplementation(({ data }: { data: Record<string, unknown> }) => ({
        id: 1,
        ...data,
      }));
    cardWalletUpsert = jest.fn().mockResolvedValue(wallet);
    courseEnrollmentFindFirst = jest.fn().mockResolvedValue({
      id: 42,
      courseId: 7,
      status: 'PENDING_PAYMENT',
      course: { id: 7, fee: new Prisma.Decimal(15000) },
    });
    ledgerCreate = jest.fn().mockResolvedValue({ id: 1 });
    walletUpdate = jest.fn().mockImplementation(() => ({
      id: wallet.id,
      balance: walletLockedBalance.sub(15000),
    }));
    redisGet = jest.fn().mockResolvedValue(null);
    redisAcquireLock = jest.fn().mockResolvedValue('token');
    resolveCard = jest.fn().mockResolvedValue(card);
    billFindFirst = jest.fn().mockResolvedValue(null);
    meterFindFirst = jest.fn().mockResolvedValue(null);
    currentCardFindFirst = jest.fn().mockResolvedValue({ id: card.id });
    billUpdate = jest.fn().mockResolvedValue({});

    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      nfcCard: { findFirst: currentCardFindFirst },
      bill: { findFirst: billFindFirst, update: billUpdate },
      payment: { create: jest.fn().mockResolvedValue({ id: 77 }) },
      cardWallet: {
        findUniqueOrThrow: jest.fn().mockImplementation(() => ({
          id: wallet.id,
          userId: card.userId,
          balance: walletLockedBalance,
        })),
        update: walletUpdate,
      },
      courseEnrollment: {
        findFirst: jest.fn().mockResolvedValue({
          id: 42,
          courseId: 7,
          status: 'PENDING_PAYMENT',
          course: { id: 7, fee: new Prisma.Decimal(15000) },
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      coursePayment: { create: jest.fn().mockResolvedValue({}) },
      nfcPaymentTransaction: { create: transactionCreate },
      cardWalletLedger: { create: ledgerCreate },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NfcPaymentService,
        {
          provide: PrismaService,
          useValue: {
            nfcPaymentTransaction: {
              findUnique: transactionFindUnique,
              findFirst: transactionFindFirst,
              create: transactionCreate,
            },
            nfcCard: { findFirst: cardFindFirst },
            courseEnrollment: { findFirst: courseEnrollmentFindFirst },
            bill: { findFirst: billFindFirst },
            meter: { findFirst: meterFindFirst },
            cardWallet: { upsert: cardWalletUpsert },
            $transaction: jest
              .fn()
              .mockImplementation((callback: (client: typeof tx) => unknown) =>
                callback(tx),
              ),
          },
        },
        {
          provide: DeviceAuthService,
          useValue: {
            verifyAssertion: jest.fn().mockResolvedValue({
              id: 1,
              deviceType: NfcDeviceType.PAYMENT_COUNTER,
            }),
          },
        },
        {
          provide: NfcCardService,
          useValue: {
            resolveActivePaymentCard: resolveCard,
          },
        },
        {
          provide: MeterAccountService,
          useValue: { credit: jest.fn() },
        },
        {
          provide: NotificationService,
          useValue: { createNotification: jest.fn() },
        },
        {
          provide: RedisService,
          useValue: {
            get: redisGet,
            set: jest.fn(),
            acquireLock: redisAcquireLock,
            delete: jest.fn(),
            deleteByPrefix: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get(NfcPaymentService);
  });

  it('deducts the wallet and writes one debit ledger entry', async () => {
    const result = await service.tap(dto);

    expect(result).toMatchObject({
      status: 'SUCCESS',
      success: true,
      amount: '15000.00',
      balanceAfter: '5000.00',
      referenceId: '42',
    });
    expect(walletUpdate).toHaveBeenCalledWith({
      where: { id: wallet.id },
      data: { balance: { decrement: new Prisma.Decimal(15000) } },
    });
    expect(ledgerCreate).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        walletId: wallet.id,
        entryType: CardLedgerEntryType.DEBIT,
        serviceType: NfcPaymentServiceType.COURSE,
        referenceId: '42',
      }),
    });
  });

  it('debits the wallet and settles a bill for the linked meter', async () => {
    resolveCard.mockResolvedValue({ ...card, meterId: 12 });
    billFindFirst.mockResolvedValue({
      id: 42, meterId: 12, status: 'UNPAID', amount: new Prisma.Decimal(15000), payments: [],
    });

    await expect(service.tap({ ...dto, serviceType: NfcPaymentServiceType.METER_PAYMENT }))
      .resolves.toMatchObject({ success: true, balanceAfter: '5000.00' });
    expect(billFindFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        meter: expect.objectContaining({ id: 12, nfcCards: expect.any(Object) }),
      }),
    }));
    expect(billUpdate).toHaveBeenCalledWith({ where: { id: 42 }, data: { status: 'PAID' } });
  });

  it('does not debit the wallet when the meter link changes during a tap', async () => {
    resolveCard.mockResolvedValue({ ...card, meterId: 12 });
    billFindFirst.mockResolvedValue({
      id: 42, meterId: 12, status: 'UNPAID', amount: new Prisma.Decimal(15000), payments: [],
    });
    currentCardFindFirst.mockResolvedValue(null);

    await expect(service.tap({ ...dto, serviceType: NfcPaymentServiceType.METER_PAYMENT }))
      .rejects.toMatchObject({ status: 403 });
    expect(walletUpdate).not.toHaveBeenCalled();
  });

  it('pays a member bill from the linked card and rejects an outdated confirmation amount', async () => {
    resolveCard.mockResolvedValue({ ...card, meterId: 12 });
    billFindFirst.mockResolvedValue({
      id: 42, meterId: 12, status: 'UNPAID', amount: new Prisma.Decimal(15000), payments: [],
    });
    const member = { cardId: card.id, userId: card.userId, meterId: 12 };
    const requestId = dto.requestId;

    await expect(service.payMemberBill(member, 42, { requestId, amount: '14000' }))
      .rejects.toMatchObject({ status: 400 });
    expect(walletUpdate).not.toHaveBeenCalled();

    await expect(service.payMemberBill(member, 42, { requestId, amount: '15000' }))
      .resolves.toMatchObject({ success: true, balanceAfter: '5000.00' });
    expect(transactionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ deviceId: null, cardId: card.id, paymentId: 77 }),
    });
  });

  it('rejects a bill outside the signed-in member meter before spending', async () => {
    await expect(service.payMemberBill({ cardId: 3, userId: 5, meterId: 12 }, 99, {
      requestId: dto.requestId, amount: '15000',
    })).rejects.toMatchObject({ status: 404 });
    expect(billFindFirst).toHaveBeenCalledWith({
      where: { id: 99, meterId: 12, deletedAt: null },
      select: { amount: true },
    });
    expect(walletUpdate).not.toHaveBeenCalled();
  });

  it('does not resolve a different prepaid meter for a linked card', async () => {
    resolveCard.mockResolvedValue({ ...card, meterId: 12 });
    await expect(service.tap({ ...dto, serviceType: NfcPaymentServiceType.METER_PAYMENT, referenceId: '99' }))
      .rejects.toMatchObject({ status: 404 });
    expect(meterFindFirst).toHaveBeenCalledWith({
      where: { id: 99, AND: [expect.objectContaining({ id: 12 })] },
    });
    expect(walletUpdate).not.toHaveBeenCalled();
  });

  it('pays a course from the card resolved for the signed-in user', async () => {
    const result = await service.payCourseWithWallet(5, 42);

    expect(result).toMatchObject({
      status: 'SUCCESS',
      success: true,
      balanceAfter: '5000.00',
    });
    expect(cardFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining({ userId: 5, deletedAt: null }),
      }),
    );
    expect(walletUpdate).toHaveBeenCalled();
  });

  it('returns INSUFFICIENT_FUNDS without moving money', async () => {
    walletLockedBalance = new Prisma.Decimal(1000);

    const result = await service.tap(dto);

    expect(result).toMatchObject({
      status: 'INSUFFICIENT_FUNDS',
      success: false,
      balanceAfter: '1000.00',
    });
    expect(walletUpdate).not.toHaveBeenCalled();
    expect(ledgerCreate).not.toHaveBeenCalled();
    expect(transactionCreate).toHaveBeenCalledWith({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: expect.objectContaining({
        status: NfcPaymentStatus.FAILED,
        failureCode: 'INSUFFICIENT_FUNDS',
      }),
    });
  });

  it('returns the first transaction for a replayed request id', async () => {
    transactionFindUnique.mockResolvedValue({
      id: 9,
      status: NfcPaymentStatus.SUCCESS,
      failureCode: null,
      serviceType: NfcPaymentServiceType.COURSE,
      amount: new Prisma.Decimal(15000),
      referenceId: '42',
      balanceAfter: new Prisma.Decimal(5000),
    });

    const result = await service.tap(dto);

    expect(result).toMatchObject({
      status: 'SUCCESS',
      transactionId: 9,
      duplicate: true,
    });
    expect(cardWalletUpsert).not.toHaveBeenCalled();
    expect(walletUpdate).not.toHaveBeenCalled();
  });
});
