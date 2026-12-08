import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { DeviceAuthService } from '../devices/device-auth.service';
import { NfcCardService } from './nfc-card.service';
import { NfcService } from './nfc.service';

// @nestjs/config v12 is ESM-only; Jest's registry cannot load it.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

describe('NfcCardService', () => {
  let service: NfcCardService;
  let userFindFirst: jest.Mock;
  let cardFindUnique: jest.Mock;
  let cardFindFirst: jest.Mock;
  let cardCreate: jest.Mock;
  let cardUpdate: jest.Mock;
  let meterFindFirst: jest.Mock;

  const activeUser = {
    id: 5,
    name: 'Aung Aung',
    status: 'ACTIVE',
    role: 'MEMBER',
    deletedAt: null,
  };

  const activeCard = {
    id: 1,
    cardIdentifier: 'CARD-1',
    cardType: 'CUSTOMER',
    status: 'ACTIVE',
    userId: 5,
    expiresAt: null,
    deletedAt: null,
    user: activeUser,
  };

  beforeEach(async () => {
    userFindFirst = jest.fn().mockResolvedValue(activeUser);
    cardFindUnique = jest.fn().mockResolvedValue(null);
    cardFindFirst = jest.fn().mockResolvedValue(activeCard);
    meterFindFirst = jest.fn().mockResolvedValue({ id: 12 });
    cardCreate = jest.fn().mockResolvedValue({
      ...activeCard,
      issuedAt: new Date(),
      blockedAt: null,
      lastUsedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    cardUpdate = jest.fn().mockResolvedValue({
      ...activeCard,
      publicId: 'public-card-1',
      issuedAt: new Date(),
      blockedAt: null,
      lastUsedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NfcCardService,
        {
          provide: PrismaService,
          useValue: {
            user: { findFirst: userFindFirst },
            meter: { findFirst: meterFindFirst },
            nfcCard: {
              findUnique: cardFindUnique,
              findFirst: cardFindFirst,
              create: cardCreate,
              update: cardUpdate,
            },
          },
        },
      ],
    }).compile();

    service = module.get(NfcCardService);
  });

  describe('register', () => {
    const dto = {
      cardIdentifier: 'CARD-1',
      cardType: 'CUSTOMER' as const,
      userId: 5,
    };

    it('rejects an unknown user', async () => {
      userFindFirst.mockResolvedValue(null);

      await expect(service.register(dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rejects an inactive user', async () => {
      userFindFirst.mockResolvedValue({ ...activeUser, status: 'INACTIVE' });

      await expect(service.register(dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects an employee card for a non-employee user', async () => {
      await expect(
        service.register({ ...dto, cardType: 'EMPLOYEE' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a card that is already assigned', async () => {
      cardFindUnique.mockResolvedValue(activeCard);

      await expect(service.register(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(cardCreate).not.toHaveBeenCalled();
    });

    it('assigns a fresh card to an active user', async () => {
      await expect(service.register(dto)).resolves.toMatchObject({
        cardIdentifier: 'CARD-1',
        userName: 'Aung Aung',
      });
      expect(cardCreate).toHaveBeenCalled();
    });

    it('links a customer card to an active meter on issue', async () => {
      await service.register({ ...dto, meterId: 12 });
      expect(meterFindFirst).toHaveBeenCalledWith({
        where: { id: 12, deletedAt: null, status: 'ACTIVE' },
        select: { id: true },
      });
      expect(cardCreate.mock.calls[0][0].data).toMatchObject({ meterId: 12, userId: 5 });
    });

    it('rejects linking a card to an unavailable meter', async () => {
      meterFindFirst.mockResolvedValue(null);
      await expect(service.register({ ...dto, meterId: 12 })).rejects.toBeInstanceOf(NotFoundException);
      expect(cardCreate).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('links an existing card without replacing its holder', async () => {
      await service.update(1, { meterId: 12 });
      expect(cardUpdate.mock.calls[0][0].data).toMatchObject({
        meter: { connect: { id: 12 } },
        user: { connect: { id: 5 } },
      });
    });
    it('updates only fields supplied by the form and preserves omitted values', async () => {
      cardFindFirst.mockResolvedValueOnce(activeCard).mockResolvedValueOnce(null);
      await service.update(1, { cardIdentifier: 'CARD-1-UPDATED' });

      expect(cardUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({
            cardIdentifier: 'CARD-1-UPDATED',
            user: { connect: { id: 5 } },
          }),
        }),
      );
      expect(cardUpdate.mock.calls[0][0].data).not.toHaveProperty('cardType');
      expect(cardUpdate.mock.calls[0][0].data).not.toHaveProperty('expiresAt');
    });

    it('can clear an expiry explicitly', async () => {
      await service.update(1, { expiresAt: null });

      expect(cardUpdate.mock.calls[0][0].data).toHaveProperty('expiresAt', null);
    });
  });

  describe('resolveActiveCard', () => {
    it('rejects an unknown card', async () => {
      cardFindUnique.mockResolvedValue(null);

      await expect(
        service.resolveActiveCard('CARD-1', 'CUSTOMER'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects a card of the wrong type', async () => {
      cardFindUnique.mockResolvedValue({
        ...activeCard,
        cardType: 'EMPLOYEE',
      });

      await expect(
        service.resolveActiveCard('CARD-1', 'CUSTOMER'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it.each(['BLOCKED', 'LOST', 'EXPIRED'])(
      'rejects a %s card',
      async (status) => {
        cardFindUnique.mockResolvedValue({ ...activeCard, status });

        await expect(
          service.resolveActiveCard('CARD-1', 'CUSTOMER'),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('rejects a card past its expiry even if still ACTIVE', async () => {
      cardFindUnique.mockResolvedValue({
        ...activeCard,
        expiresAt: new Date(Date.now() - 1000),
      });

      await expect(
        service.resolveActiveCard('CARD-1', 'CUSTOMER'),
      ).rejects.toThrow('expired');
    });

    it('rejects a card whose holder is inactive', async () => {
      cardFindUnique.mockResolvedValue({
        ...activeCard,
        user: { ...activeUser, status: 'INACTIVE' },
      });

      await expect(
        service.resolveActiveCard('CARD-1', 'CUSTOMER'),
      ).rejects.toThrow('holder is not active');
    });

    it('resolves an active card to its holder', async () => {
      cardFindUnique.mockResolvedValue(activeCard);

      await expect(
        service.resolveActiveCard('CARD-1', 'CUSTOMER'),
      ).resolves.toMatchObject({ userId: 5 });
    });
  });
});

describe('NfcService.scan', () => {
  let service: NfcService;
  let verifyAssertion: jest.Mock;
  let resolveActiveCard: jest.Mock;
  let meterFindMany: jest.Mock;
  let billGroupBy: jest.Mock;
  let scanLogCreate: jest.Mock<Promise<unknown>, [Prisma.NfcScanLogCreateArgs]>;
  let cardUpdate: jest.Mock;
  let transaction: jest.Mock;

  const counterDevice = {
    id: 2,
    deviceCode: 'COUNTER-01',
    deviceType: 'PAYMENT_COUNTER',
    status: 'ACTIVE',
  };

  const card = {
    id: 1,
    userId: 5,
    user: { id: 5, name: 'Aung Aung' },
  };

  const dto = {
    deviceCode: 'COUNTER-01',
    requestId: 'req-1',
    timestamp: new Date().toISOString(),
    signature: 'sig',
    cardIdentifier: 'CARD-1',
  };

  beforeEach(async () => {
    verifyAssertion = jest.fn().mockResolvedValue(counterDevice);
    resolveActiveCard = jest.fn().mockResolvedValue(card);
    meterFindMany = jest.fn().mockResolvedValue([
      {
        id: 10,
        meterNumber: 'WM-0001',
        billingType: 'POSTPAID',
        account: null,
      },
    ]);
    billGroupBy = jest
      .fn()
      .mockResolvedValue([
        { meterId: 10, _sum: { amount: new Prisma.Decimal(100) } },
      ]);
    scanLogCreate = jest
      .fn<Promise<unknown>, [Prisma.NfcScanLogCreateArgs]>()
      .mockResolvedValue({ id: 1 });
    cardUpdate = jest.fn().mockResolvedValue({ id: 1 });
    transaction = jest
      .fn()
      .mockImplementation((ops: Promise<unknown>[]) => Promise.all(ops));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NfcService,
        {
          provide: PrismaService,
          useValue: {
            meter: { findMany: meterFindMany },
            bill: { groupBy: billGroupBy },
            nfcScanLog: { create: scanLogCreate },
            nfcCard: { update: cardUpdate },
            $transaction: transaction,
          },
        },
        {
          provide: DeviceAuthService,
          useValue: { verifyAssertion },
        },
        {
          provide: NfcCardService,
          useValue: { resolveActiveCard },
        },
      ],
    }).compile();

    service = module.get(NfcService);
  });

  it('identifies the customer and their meters without touching money', async () => {
    const result = await service.scan(dto);

    expect(result.customer).toEqual({ id: 5, displayName: 'Aung Aung' });
    expect(result.meters).toEqual([
      {
        id: 10,
        meterNumber: 'WM-0001',
        billingType: 'POSTPAID',
        outstandingAmount: '100.00',
      },
    ]);
    expect(scanLogCreate).toHaveBeenCalledTimes(1);
    expect(scanLogCreate.mock.calls[0][0].data).toMatchObject({
      result: 'SUCCESS',
      purpose: 'PAYMENT',
    });
    expect(cardUpdate).toHaveBeenCalled();
  });

  it('rejects a device that is not a payment counter', async () => {
    verifyAssertion.mockResolvedValue({
      ...counterDevice,
      deviceType: 'ATTENDANCE',
    });

    await expect(service.scan(dto)).rejects.toBeInstanceOf(ForbiddenException);
    expect(resolveActiveCard).not.toHaveBeenCalled();
  });

  it('rejects a replayed request without side effects', async () => {
    transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '7.9.1',
      }),
    );

    await expect(service.scan(dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs and rethrows a card rejection', async () => {
    resolveActiveCard.mockRejectedValue(
      new BadRequestException('Card is blocked'),
    );

    await expect(service.scan(dto)).rejects.toBeInstanceOf(BadRequestException);
    expect(scanLogCreate).toHaveBeenCalledTimes(1);
    expect(scanLogCreate.mock.calls[0][0].data).toMatchObject({
      result: 'REJECTED',
      errorCode: 'Card is blocked',
    });
    expect(cardUpdate).not.toHaveBeenCalled();
  });
});

describe('NfcService.previewPayment', () => {
  let service: NfcService;
  let meterFindFirst: jest.Mock;
  let accountFindFirst: jest.Mock;
  let billFindMany: jest.Mock<Promise<unknown>, [Prisma.BillFindManyArgs]>;

  const prepaidMeter = {
    id: 8,
    meterNumber: 'WM-0008',
    billingType: 'PREPAID',
  };

  const postpaidMeter = {
    id: 7,
    meterNumber: 'WM-0007',
    billingType: 'POSTPAID',
  };

  beforeEach(async () => {
    meterFindFirst = jest.fn().mockResolvedValue(prepaidMeter);
    accountFindFirst = jest.fn().mockResolvedValue({
      id: 3,
      balance: new Prisma.Decimal('5000.00'),
    });
    billFindMany = jest
      .fn<Promise<unknown>, [Prisma.BillFindManyArgs]>()
      .mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NfcService,
        {
          provide: PrismaService,
          useValue: {
            meter: { findFirst: meterFindFirst },
            meterAccount: { findFirst: accountFindFirst },
            bill: { findMany: billFindMany },
          },
        },
        {
          provide: DeviceAuthService,
          useValue: { verifyAssertion: jest.fn() },
        },
        {
          provide: NfcCardService,
          useValue: { resolveActiveCard: jest.fn() },
        },
      ],
    }).compile();

    service = module.get(NfcService);
  });

  it('rejects a meter that does not exist', async () => {
    meterFindFirst.mockResolvedValue(null);

    await expect(service.previewPayment({ meterId: 99 })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('previews a prepaid recharge with decimal projection', async () => {
    const preview = await service.previewPayment({ meterId: 8, amount: 10000 });

    expect(preview).toEqual({
      billingType: 'PREPAID',
      meterId: 8,
      meterNumber: 'WM-0008',
      currentBalance: '5000.00',
      rechargeAmount: '10000.00',
      projectedBalance: '15000.00',
    });
  });

  it('previews a prepaid meter without an account as zero balance', async () => {
    accountFindFirst.mockResolvedValue(null);

    const preview = await service.previewPayment({ meterId: 8 });

    expect(preview).toMatchObject({
      currentBalance: '0.00',
      rechargeAmount: null,
      projectedBalance: null,
    });
  });

  it('lists outstanding bills for a postpaid meter', async () => {
    meterFindFirst.mockResolvedValue(postpaidMeter);
    billFindMany.mockResolvedValue([
      {
        id: 12,
        amount: new Prisma.Decimal('3075.00'),
        dueDate: new Date('2026-12-01T00:00:00Z'),
        status: 'UNPAID',
      },
    ]);

    const preview = await service.previewPayment({ meterId: 7 });

    expect(preview).toMatchObject({
      billingType: 'POSTPAID',
      bills: [{ id: 12, amount: '3075.00', status: 'UNPAID' }],
    });
    expect(billFindMany).toHaveBeenCalledTimes(1);
    expect(billFindMany.mock.calls[0][0].where).toMatchObject({
      meterId: 7,
      status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE'] },
    });
  });

  it('rejects a selected bill that is not outstanding for the meter', async () => {
    meterFindFirst.mockResolvedValue(postpaidMeter);
    billFindMany.mockResolvedValue([]);

    await expect(
      service.previewPayment({ meterId: 7, billId: 12 }),
    ).rejects.toThrow(NotFoundException);
  });
});
