import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from 'generated/prisma/enums';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { AuthService } from './auth.service';
import { RolesGuard } from './guards/roles.guard';
import { PaymentsController } from '../payments/payments.controller';
import { RateLimiterService } from '../redis/rate-limiter.service';

jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('@nestjs/passport', () => ({ AuthGuard: () => class {} }));
jest.mock('uuid', () => ({ v4: () => 'test-uuid' }));

describe('staff access', () => {
  it('denies owner registration when registration has not been enabled', async () => {
    const create = jest.fn();
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: ConfigService, useValue: { get: jest.fn() } },
        { provide: JwtService, useValue: {} },
        { provide: RateLimiterService, useValue: {} },
        {
          provide: PrismaService,
          useValue: { user: { findFirst: jest.fn(), create } },
        },
      ],
    }).compile();

    await expect(
      module.get(AuthService).register({
        name: 'New user',
        email: 'new@example.test',
        password: 'example-password',
        registrationKey: 'unconfigured-key',
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(create).not.toHaveBeenCalled();
  });

  it('denies members access to payment approval', () => {
    const context = new ExecutionContextHost(
      [{ user: { role: Role.MEMBER } }],
      PaymentsController,
      PaymentsController.prototype.approvePayment,
    );
    expect(new RolesGuard(new Reflector()).canActivate(context)).toBe(false);
  });
});
