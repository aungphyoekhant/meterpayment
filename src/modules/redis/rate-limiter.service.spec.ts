import { Logger } from '@nestjs/common';
import { RateLimiterService } from './rate-limiter.service';

function serviceWith(client: {
  incr?: jest.Mock;
  expire?: jest.Mock;
  ttl?: jest.Mock;
}) {
  return new RateLimiterService({
    incr: jest.fn().mockResolvedValue(1),
    expire: jest.fn().mockResolvedValue(1),
    ttl: jest.fn().mockResolvedValue(60),
    ...client,
  } as never);
}

describe('RateLimiterService', () => {
  let error: jest.SpyInstance;

  beforeEach(() => {
    error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => error.mockRestore());

  it('starts the window on the first hit', async () => {
    const expire = jest.fn().mockResolvedValue(1);
    const service = serviceWith({
      incr: jest.fn().mockResolvedValue(1),
      expire,
    });

    await expect(service.consume('login', 'a@b.c', 5, 60)).resolves.toEqual({
      allowed: true,
      limit: 5,
      remaining: 4,
      retryAfterSeconds: 60,
    });
    expect(expire).toHaveBeenCalledWith('rate:login:a@b.c', 60);
  });

  it('does not reset the window on later hits', async () => {
    const expire = jest.fn();
    const service = serviceWith({
      incr: jest.fn().mockResolvedValue(3),
      expire,
    });

    await service.consume('login', 'a@b.c', 5, 60);

    expect(expire).not.toHaveBeenCalled();
  });

  it('blocks once the count passes the limit', async () => {
    const service = serviceWith({
      incr: jest.fn().mockResolvedValue(6),
      ttl: jest.fn().mockResolvedValue(42),
    });

    await expect(service.consume('login', 'a@b.c', 5, 60)).resolves.toEqual({
      allowed: false,
      limit: 5,
      remaining: 0,
      retryAfterSeconds: 42,
    });
  });

  it('fails open when Redis errors, so a outage cannot lock users out', async () => {
    const service = serviceWith({
      incr: jest.fn().mockRejectedValue(new Error('down')),
    });

    await expect(
      service.consume('login', 'a@b.c', 5, 60),
    ).resolves.toMatchObject({ allowed: true, remaining: 5 });
    expect(error).toHaveBeenCalled();
  });
});
