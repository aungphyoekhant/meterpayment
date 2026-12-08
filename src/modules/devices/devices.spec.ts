import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { generateKeyPairSync, sign } from 'node:crypto';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { RateLimiterService } from 'src/modules/redis/rate-limiter.service';
import { DeviceAuthService } from './device-auth.service';
import { DevicesService } from './devices.service';

// @nestjs/config v12 is ESM-only; Jest's registry cannot load it.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

const { publicKey, privateKey } = generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

function signFields(fields: string[]): string {
  return sign(null, Buffer.from(fields.join('.')), privateKey).toString(
    'base64',
  );
}

describe('DeviceAuthService', () => {
  let service: DeviceAuthService;
  let deviceFindFirst: jest.Mock;
  let deviceUpdate: jest.Mock<Promise<unknown>, [Prisma.NfcDeviceUpdateArgs]>;
  let consume: jest.Mock;

  const device = {
    id: 1,
    deviceCode: 'COUNTER-01',
    status: 'ACTIVE',
    publicKey,
  };

  const assertion = (timestamp = new Date().toISOString()) => ({
    deviceCode: 'COUNTER-01',
    requestId: 'req-1',
    timestamp,
    signature: signFields(['COUNTER-01', 'req-1', timestamp]),
  });

  beforeEach(async () => {
    deviceFindFirst = jest.fn().mockResolvedValue(device);
    deviceUpdate = jest
      .fn<Promise<unknown>, [Prisma.NfcDeviceUpdateArgs]>()
      .mockResolvedValue(device);
    consume = jest.fn().mockResolvedValue({
      allowed: true,
      limit: 60,
      remaining: 59,
      retryAfterSeconds: 60,
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeviceAuthService,
        {
          provide: PrismaService,
          useValue: {
            nfcDevice: { findFirst: deviceFindFirst, update: deviceUpdate },
          },
        },
        { provide: RateLimiterService, useValue: { consume } },
      ],
    }).compile();

    service = module.get(DeviceAuthService);
  });

  it('accepts a correctly signed assertion and records last seen', async () => {
    await expect(service.verifyAssertion(assertion())).resolves.toMatchObject({
      id: 1,
    });
    expect(deviceUpdate).toHaveBeenCalledTimes(1);
    const updateArgs = deviceUpdate.mock.calls[0][0];
    expect(updateArgs.where).toEqual({ id: 1 });
    expect(updateArgs.data.lastSeenAt).toBeInstanceOf(Date);
  });

  it('binds endpoint-specific fields into the signature', async () => {
    const timestamp = new Date().toISOString();
    const base = ['COUNTER-01', 'req-2', timestamp];

    const good = {
      deviceCode: 'COUNTER-01',
      requestId: 'req-2',
      timestamp,
      signature: signFields([...base, 'CARD-99']),
    };
    await expect(
      service.verifyAssertion(good, ['CARD-99']),
    ).resolves.toBeDefined();

    const omittedField = {
      ...good,
      signature: signFields(base),
    };
    await expect(
      service.verifyAssertion(omittedField, ['CARD-99']),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an unknown device', async () => {
    deviceFindFirst.mockResolvedValue(null);

    await expect(service.verifyAssertion(assertion())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a device that is not active', async () => {
    deviceFindFirst.mockResolvedValue({ ...device, status: 'MAINTENANCE' });

    await expect(service.verifyAssertion(assertion())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects a timestamp outside the freshness window', async () => {
    const stale = new Date(Date.now() - 120_000).toISOString();

    await expect(
      service.verifyAssertion(assertion(stale)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a tampered signature', async () => {
    const bad = {
      ...assertion(),
      signature: Buffer.from('not-a-signature').toString('base64'),
    };

    await expect(service.verifyAssertion(bad)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('preserves the real device budget when an unsigned caller claims its code', async () => {
    await expect(
      service.verifyAssertion({
        ...assertion(),
        signature: Buffer.from('invalid').toString('base64'),
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(consume).not.toHaveBeenCalled();
  });

  it('rejects once the device exceeds its request budget', async () => {
    consume.mockResolvedValue({
      allowed: false,
      limit: 60,
      remaining: 0,
      retryAfterSeconds: 30,
    });

    await expect(service.verifyAssertion(assertion())).rejects.toMatchObject({
      status: 429,
    });
    expect(deviceUpdate).not.toHaveBeenCalled();
  });
});

describe('DevicesService', () => {
  let service: DevicesService;
  let deviceCreate: jest.Mock<Promise<unknown>, [Prisma.NfcDeviceCreateArgs]>;
  let deviceFindFirst: jest.Mock;
  let deviceUpdate: jest.Mock<Promise<unknown>, [Prisma.NfcDeviceUpdateArgs]>;

  const storedDevice = {
    id: 1,
    deviceCode: 'COUNTER-01',
    name: 'Counter',
    deviceType: 'PAYMENT_COUNTER',
    location: null,
    status: 'ACTIVE',
    publicKey,
    lastSeenAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    deviceCreate = jest
      .fn<Promise<unknown>, [Prisma.NfcDeviceCreateArgs]>()
      .mockResolvedValue(storedDevice);
    deviceFindFirst = jest.fn().mockResolvedValue(storedDevice);
    deviceUpdate = jest
      .fn<Promise<unknown>, [Prisma.NfcDeviceUpdateArgs]>()
      .mockResolvedValue(storedDevice);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DevicesService,
        {
          provide: PrismaService,
          useValue: {
            nfcDevice: {
              create: deviceCreate,
              findFirst: deviceFindFirst,
              update: deviceUpdate,
            },
          },
        },
        {
          provide: DeviceAuthService,
          useValue: { verifyAssertion: jest.fn() },
        },
      ],
    }).compile();

    service = module.get(DevicesService);
  });

  it('returns the private key exactly once and never echoes it back later', async () => {
    const result = await service.register({
      deviceCode: 'COUNTER-01',
      name: 'Counter',
      deviceType: 'PAYMENT_COUNTER',
    } as never);

    expect(result.privateKey).toContain('PRIVATE KEY');
    expect(result).not.toHaveProperty('publicKey');
    expect(deviceCreate).toHaveBeenCalledTimes(1);
    expect(deviceCreate.mock.calls[0][0].data.publicKey).toContain(
      'PUBLIC KEY',
    );

    const fetched = await service.getDevice(1);
    expect(fetched).not.toHaveProperty('privateKey');
  });

  it('rejects a duplicate device code', async () => {
    deviceCreate.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '7.9.1',
      }),
    );

    await expect(
      service.register({
        deviceCode: 'COUNTER-01',
        name: 'Counter',
        deviceType: 'PAYMENT_COUNTER',
      } as never),
    ).rejects.toThrow('already registered');
  });

  it('rotates the stored public key and invalidates the old credential', async () => {
    const result = await service.rotateCredential(1);

    expect(result.privateKey).toContain('PRIVATE KEY');
    expect(deviceUpdate).toHaveBeenCalledTimes(1);
    const updateArgs = deviceUpdate.mock.calls[0][0];
    expect(updateArgs.where).toEqual({ id: 1 });
    expect(updateArgs.data.publicKey).toContain('PUBLIC KEY');
  });
});
