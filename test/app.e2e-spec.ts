import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Prisma } from 'generated/prisma/client';
import { App } from 'supertest/types';
import request from 'supertest';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { TransformInterceptor } from '../src/common/interceptor/transform.interceptor';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { S3Service } from '../src/modules/s3/s3.service';
import { REDIS_CLIENT } from '../src/modules/redis/redis.constants';

describe('HTTP authorization', () => {
  let app: INestApplication<App>;
  let memberToken: string;
  let ownerToken: string;
  let cardActive = true;
  const cardLogin = {
    cardIdentifier: 'EXAMPLE-CARD',
    email: 'member@example.test',
    password: 'test-card-password',
  };
  let cardPasswordHash: string;
  const meter = {
    id: 7,
    meterNumber: 'M-7',
    phone: '090000007',
    status: 'ACTIVE',
  };
  const bills = [
    { id: 10, meterId: 7 },
    { id: 11, meterId: 8 },
  ];
  const pilotMeters = [
    { ...meter, memberName: 'First Member' },
    { id: 9, meterNumber: 'M-9', memberName: 'Second Member' },
  ];
  const pilotReadings = [
    {
      id: 101,
      meterId: 7,
      reading: new Prisma.Decimal(100),
      readingDate: new Date('2026-10-31'),
    },
    {
      id: 102,
      meterId: 7,
      reading: new Prisma.Decimal(120),
      readingDate: new Date('2026-11-15'),
    },
    {
      id: 103,
      meterId: 9,
      reading: new Prisma.Decimal(230),
      readingDate: new Date('2026-11-15'),
    },
  ];
  const issuedBills: (Prisma.BillCreateManyInput & { id: number })[] = [];
  let walletBalance = new Prisma.Decimal(0);
  const topUps: Array<Prisma.CardTopUpRequestUncheckedCreateInput & { id: number }> = [];
  const prisma = {
    nfcCard: {
      findFirst: async ({ where }: { where: { id?: number; userId?: number; meterId?: number; cardIdentifier?: string; user?: { email: string } } }) =>
        cardActive && (where.user
          ? where.cardIdentifier === cardLogin.cardIdentifier && where.user.email === cardLogin.email
          : where.id === 20 && where.userId === 21 && (where.meterId === undefined || where.meterId === meter.id))
          ? { id: 20, userId: 21, meter, cardIdentifier: cardLogin.cardIdentifier, user: { password: cardPasswordHash } }
          : null,
      findMany: async () => [],
    },
    cardWallet: {
      findFirst: async ({ where }: { where: { cardId: number; userId: number } }) =>
        where.cardId === 20 && where.userId === 21 ? { balance: walletBalance } : null,
      upsert: async () => ({ id: 3, userId: 21 }),
      update: async ({ data }: { data: { balance: { increment: Prisma.Decimal } } }) => {
        walletBalance = walletBalance.add(data.balance.increment);
        return { balance: walletBalance };
      },
    },
    cardWalletLedger: { create: async () => ({ id: 1 }) },
    cardTopUpRequest: {
      create: async ({ data }: { data: Prisma.CardTopUpRequestUncheckedCreateInput }) => {
        const request = { ...data, id: 1, status: 'PENDING' as const };
        topUps.push(request);
        return request;
      },
      findUnique: async () => null,
      findMany: async ({ where }: { where: { cardId: number; userId: number } }) =>
        topUps.filter((item) => item.cardId === where.cardId && item.userId === where.userId)
          .map(({ id, status }) => ({ id, status })),
      findFirst: async ({ where }: { where: { id: number; status: string } }) =>
        topUps.find((item) => item.id === where.id && item.status === where.status),
      updateMany: async ({ where, data }: { where: { id: number; status: string }; data: { status: 'APPROVED' | 'REJECTED' } }) => {
        const request = topUps.find((item) => item.id === where.id && item.status === where.status);
        if (!request) return { count: 0 };
        request.status = data.status;
        return { count: 1 };
      },
    },
    $queryRaw: async () => pilotMeters,
    $transaction: async (operation: (tx: typeof prisma) => unknown) =>
      operation(prisma),
    payment: {
      findUnique: async () => null,
      create: async ({ data }: { data: object }) => ({ id: 1, ...data }),
    },
    meter: {
      findFirst: async ({
        where,
      }: {
        where: { id?: number; meterNumber?: string; phone?: string; nfcCards?: { some: { id: number; userId: number } } };
      }) =>
        where.nfcCards && (!cardActive || where.nfcCards.some.id !== 20 || where.nfcCards.some.userId !== 21)
          ? null
          : where.id === 8 && !where.nfcCards
          ? { ...meter, id: 8, meterNumber: 'M-8' }
          : where.id === meter.id ||
        (where.meterNumber === meter.meterNumber && where.phone === meter.phone)
          ? meter
          : null,
    },
    user: { findFirst: async () => ({ id: 1, role: 'OWNER' }) },
    meterReading: {
      findMany: async ({
        where,
      }: {
        where: { readingDate: { gte?: Date; lt: Date } };
      }) => {
        const { gte, lt } = where.readingDate;
        return pilotReadings.filter(
          ({ readingDate }) => readingDate < lt && (!gte || readingDate >= gte),
        );
      },
    },
    bill: {
      groupBy: async () => [{ status: 'UNPAID', _count: { _all: 2 } }],
      findMany: async ({
        where,
      }: {
        where: { meterId?: number; OR?: unknown[] };
      }) =>
        where.OR
          ? issuedBills
          : [...bills, ...issuedBills].filter(
              (bill) =>
                where.meterId === undefined || bill.meterId === where.meterId,
            ),
      count: async ({ where }: { where: { meterId?: number } }) =>
        [...bills, ...issuedBills].filter(
          (bill) =>
            where.meterId === undefined || bill.meterId === where.meterId,
        ).length,
      createManyAndReturn: async ({
        data,
      }: {
        data: Prisma.BillCreateManyInput[];
      }) => {
        const inserted = data.map((bill, index) => ({
          ...bill,
          id: 20 + issuedBills.length + index,
          unitPrice: new Prisma.Decimal(String(bill.unitPrice)),
        }));
        issuedBills.push(...inserted);
        return inserted.map(({ id, meterId }) => ({ id, meterId }));
      },
      findFirst: async ({
        where,
        include,
      }: {
        where: { id?: number; meterId?: number; billingPeriod?: string };
        include?: object;
      }) => {
        if (where.billingPeriod)
          return issuedBills.find(
            ({ billingPeriod }) => billingPeriod === where.billingPeriod,
          );
        const bill = [...bills, ...issuedBills].find(
          (bill) =>
            bill.id === where.id &&
            (where.meterId === undefined || bill.meterId === where.meterId),
        );
        return bill && include
          ? {
              ...bill,
              amount: new Prisma.Decimal(100),
              status: 'UNPAID',
              payments: [],
            }
          : bill;
      },
    },
  };

  before(async () => {
    cardPasswordHash = await bcrypt.hash(cardLogin.password, 4);
    Object.assign(process.env, {
      JWT_ACCESS_SECRET: 'local-test-signing-key',
      SEAWEEDFS_ENDPOINT: 'http://localhost:8333',
      SEAWEEDFS_ACCESS_KEY: 'local-test',
      SEAWEEDFS_SECRET_KEY: 'local-test',
      SEAWEEDFS_BUCKET: 'local-test',
      OWNER_REGISTRATION_KEY: '',
      POSTPAID_BILL_REVIEW_REQUIRED: 'true',
    });
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(S3Service)
      .useValue({ uploadFile: async () => 'payments/test.png' })
      .overrideProvider(REDIS_CLIENT)
      .useValue({
        incr: async () => 1,
        expire: async () => 1,
        ttl: async () => 60,
        get: async () => null,
        set: async () => 'OK',
        del: async () => 1,
        eval: async () => 1,
        scan: async () => ['0', []],
        quit: async () => 'OK',
        on: () => undefined,
      })
      .compile();

    app = fixture.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new TransformInterceptor(app.get(Reflector)));
    await app.listen(0, '127.0.0.1');

    const login = await request(app.getHttpServer())
      .post('/meters/login')
      .send({ meterNumber: meter.meterNumber, phone: meter.phone })
      .expect(201);
    assert.equal(typeof login.body.data.accessToken, 'string');
    memberToken = login.body.data.accessToken;
    ownerToken = app.get(JwtService).sign({ sub: 1 });
  });

  after(async () => {
    await app?.close();
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get('/bills/member').expect(401);
  });

  it('requires card-based meter sign-in to spend the NFC wallet', async () => {
    const api = request(app.getHttpServer());
    const input = { requestId: randomUUID(), amount: '100.00' };
    await api.post('/nfc/payments/member/bills/10').send(input).expect(401);
    await api.post('/nfc/payments/member/bills/10').auth(memberToken, { type: 'bearer' }).send(input).expect(403);
  });

  it('signs in a linked cardholder and revokes the meter session when the link is unavailable', async () => {
    const api = request(app.getHttpServer());
    await api.post('/meters/card-login').send({ ...cardLogin, password: 'wrong' }).expect(401);
    await api.post('/meters/card-login').send({ ...cardLogin, email: 'other@example.test' }).expect(401);
    const login = await api.post('/meters/card-login').send(cardLogin).expect(200);
    assert.equal(login.body.data.id, meter.id);
    assert.equal(login.body.data.user, undefined);
    const token = login.body.data.accessToken;
    await api.get('/meters/7').auth(token, { type: 'bearer' }).expect(200);
    await api.get('/meters/8').auth(token, { type: 'bearer' }).expect(404);
    cardActive = false;
    try {
      await api.get('/meters/7').auth(token, { type: 'bearer' }).expect(401);
      await api.post('/meters/card-login').send(cardLogin).expect(401);
    } finally {
      cardActive = true;
    }
  });

  it('keeps a meter wallet top-up pending until the owner approves it once', async () => {
    const api = request(app.getHttpServer());
    const walletUrl = '/nfc/wallet/member';
    await api.get(walletUrl).auth(memberToken, { type: 'bearer' }).expect(403);
    await api.post('/meters/connect-card').send(cardLogin).expect(401);
    await api.post('/meters/connect-card').auth(memberToken, { type: 'bearer' })
      .send({ ...cardLogin, password: 'wrong' }).expect(400);
    const otherMeterToken = app.get(JwtService).sign({ sub: 8, meterId: 8 });
    await api.post('/meters/connect-card').auth(otherMeterToken, { type: 'bearer' })
      .send(cardLogin).expect(400);
    const login = await api.post('/meters/connect-card').auth(memberToken, { type: 'bearer' })
      .send(cardLogin).expect(200);
    assert.equal(login.body.data.canPayWithNfcWallet, true);
    const token = login.body.data.accessToken;
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2sAAAAASUVORK5CYII=', 'base64');
    const submitted = await api.post(`${walletUrl}/top-ups`).auth(token, { type: 'bearer' })
      .field('amount', '1250').field('paymentMethod', 'KPAY').field('receiptNumber', 'WALLET-TEST')
      .attach('receiptImage', png, 'receipt.png').expect(201);
    assert.deepEqual(submitted.body.data, { id: 1, status: 'PENDING' });
    const pending = await api.get(walletUrl).auth(token, { type: 'bearer' }).expect(200);
    assert.equal(pending.body.data.balance, '0.00');
    const approveUrl = '/nfc/wallet/top-ups/1/approve';
    await api.patch(approveUrl).auth(token, { type: 'bearer' }).expect(403);
    await api.patch(approveUrl).auth(ownerToken, { type: 'bearer' }).expect(200);
    await api.patch(approveUrl).auth(ownerToken, { type: 'bearer' }).expect(404);
    const wallet = await api.get(walletUrl).auth(token, { type: 'bearer' }).expect(200);
    assert.equal(wallet.body.data.balance, '1250.00');
    const history = await api.get(`${walletUrl}/top-ups`).auth(token, { type: 'bearer' }).expect(200);
    assert.deepEqual(history.body.data, [{ id: 1, status: 'APPROVED' }]);
  });

  it('limits members to their own bills and meter', async () => {
    const api = request(app.getHttpServer());
    const response = await api
      .get('/bills/member')
      .auth(memberToken, { type: 'bearer' })
      .expect(200);
    assert.deepEqual(response.body.data.data, [bills[0]]);
    assert.equal(response.body.data.meta.total, 1);

    await api
      .get('/bills/10')
      .auth(memberToken, { type: 'bearer' })
      .expect(200);
    await api
      .get('/bills/11')
      .auth(memberToken, { type: 'bearer' })
      .expect(404);
    await api
      .get('/meters/8')
      .auth(memberToken, { type: 'bearer' })
      .expect(404);
  });

  it('denies office operations to members', async () => {
    const api = request(app.getHttpServer());
    await api
      .get('/bills/all')
      .auth(memberToken, { type: 'bearer' })
      .expect(403);
    for (const action of ['preview', 'issue']) {
      await api
        .post(`/bills/batch/${action}`)
        .auth(memberToken, { type: 'bearer' })
        .expect(403);
    }
    await api
      .patch('/payments/10/approve')
      .auth(memberToken, { type: 'bearer' })
      .expect(403);
  });

  it('returns the bill summary only to owners', async () => {
    const api = request(app.getHttpServer());
    await api.get('/bills/summary').expect(401);
    await api.get('/bills/summary').auth(memberToken, { type: 'bearer' }).expect(403);
    const response = await api
      .get('/bills/summary')
      .auth(ownerToken, { type: 'bearer' })
      .expect(200);
    assert.deepEqual(response.body.data, { total: 2, open: 2 });
  });

  it('accepts a receipt only for the signed-in member’s meter', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2sAAAAASUVORK5CYII=',
      'base64',
    );
    const submit = (billId: number) =>
      request(app.getHttpServer())
        .post('/payments')
        .auth(memberToken, { type: 'bearer' })
        .field('billId', String(billId))
        .field('paymentMethod', 'KPAY')
        .field('receiptNumber', `R-${billId}`)
        .field('idempotencyKey', randomUUID())
        .attach('transactionImage', png, 'receipt.png');

    await submit(11).expect(404);
    const payment = await submit(10).expect(201);
    assert.equal(payment.body.data.billId, 10);
    assert.equal(payment.body.data.status, 'PENDING');
  });

  it('denies owner registration when no key is configured', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'Test User',
        email: 'user@example.test',
        password: 'test-password',
        registrationKey: 'local-test',
      })
      .expect(403);
  });

  it('issues only reviewed bills, rejects stale previews, and lets the Owner resolve skipped meters', async () => {
    const api = request(app.getHttpServer());
    const input = {
      period: '2026-11',
      unitPrice: '150.00',
      dueDate: '2026-12-15',
    };
    const preview = async () =>
      (
        await api
          .post('/bills/batch/preview')
          .auth(ownerToken, { type: 'bearer' })
          .send(input)
          .expect(200)
      ).body.data;
    const issue = (previewToken: string) =>
      api
        .post('/bills/batch/issue')
        .auth(ownerToken, { type: 'bearer' })
        .send({ ...input, previewToken });
    const memberBills = () =>
      api
        .get('/bills/member')
        .auth(memberToken, { type: 'bearer' })
        .expect(200);

    await api
      .post('/bills')
      .auth(ownerToken, { type: 'bearer' })
      .send({
        meterId: 7,
        readingId: 102,
        unitPrice: 150,
        dueDate: input.dueDate,
      })
      .expect(409);

    const reviewed = await preview();
    assert.equal(reviewed.rows[0].amount, '3000.00');
    assert.equal(reviewed.rows[1].reason, 'Missing opening reading');
    assert.equal((await memberBills()).body.data.meta.total, 1);

    pilotReadings[1].reading = new Prisma.Decimal(121);
    await issue(reviewed.previewToken).expect(409);
    const refreshed = await preview();
    assert.equal(refreshed.rows[0].amount, '3150.00');
    await issue(refreshed.previewToken).expect(201);
    await issue(refreshed.previewToken).expect(409);
    assert.equal((await memberBills()).body.data.meta.total, 2);

    pilotReadings.push({
      id: 104,
      meterId: 9,
      reading: new Prisma.Decimal(200),
      readingDate: new Date('2026-10-31'),
    });
    const remaining = await preview();
    assert.equal(remaining.rows[0].status, 'SKIPPED');
    assert.equal(remaining.rows[1].amount, '4500.00');
    await issue(remaining.previewToken).expect(201);
    assert.equal((await memberBills()).body.data.meta.total, 2);
  });
});
