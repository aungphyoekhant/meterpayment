import { Logger } from '@nestjs/common';
import { RedisService } from './redis.service';

type FakeClient = {
  get: jest.Mock;
  set: jest.Mock;
  del: jest.Mock;
  eval: jest.Mock;
  scan: jest.Mock;
  quit: jest.Mock;
};

function serviceWith(overrides: Partial<FakeClient> = {}) {
  const client: FakeClient = {
    get: jest.fn(),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    eval: jest.fn().mockResolvedValue(1),
    scan: jest.fn(),
    quit: jest.fn().mockResolvedValue('OK'),
    ...overrides,
  };
  return { client, service: new RedisService(client as never) };
}

describe('RedisService', () => {
  let warn: jest.SpyInstance;
  let error: jest.SpyInstance;

  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    warn.mockRestore();
    error.mockRestore();
  });

  it('returns parsed JSON on a hit', async () => {
    const { client, service } = serviceWith({
      get: jest.fn().mockResolvedValue('{"data":[1,2]}'),
    });

    await expect(service.get('meters:active:x')).resolves.toEqual({
      data: [1, 2],
    });
    expect(client.get).toHaveBeenCalledWith('meters:active:x');
  });

  it('treats a Redis error as a miss instead of throwing', async () => {
    const { service } = serviceWith({
      get: jest.fn().mockRejectedValue(new Error('connection refused')),
    });

    await expect(service.get('k')).resolves.toBeNull();
  });

  it('treats corrupt JSON as a miss instead of throwing', async () => {
    const { service } = serviceWith({
      get: jest.fn().mockResolvedValue('{not json'),
    });

    await expect(service.get('k')).resolves.toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it('writes with a TTL in seconds', async () => {
    const { client, service } = serviceWith();

    await service.set('k', { a: 1 }, 300);

    expect(client.set).toHaveBeenCalledWith('k', '{"a":1}', 'EX', 300);
  });

  it('acquires a lock with NX and EX and returns a release token', async () => {
    const { client, service } = serviceWith({
      set: jest.fn().mockResolvedValue('OK'),
    });

    await expect(
      service.acquireLock('lock:payment:bill:1', 30),
    ).resolves.toEqual(expect.any(String));
    expect(client.set).toHaveBeenCalledWith(
      'lock:payment:bill:1',
      expect.any(String),
      'EX',
      30,
      'NX',
    );
  });

  it('returns null when the lock is already held', async () => {
    const { service } = serviceWith({ set: jest.fn().mockResolvedValue(null) });

    await expect(
      service.acquireLock('lock:payment:bill:1', 30),
    ).resolves.toBeNull();
  });

  it('releases a lock only through the compare-and-delete script', async () => {
    const { client, service } = serviceWith();

    await service.releaseLock('lock:payment:bill:1', 'token-1');

    expect(client.eval).toHaveBeenCalledWith(
      expect.stringContaining("redis.call('del', KEYS[1])"),
      1,
      'lock:payment:bill:1',
      'token-1',
    );
  });

  it('deletes named keys', async () => {
    const { client, service } = serviceWith();

    await service.delete('meters:1', 'meters:2');

    expect(client.del).toHaveBeenCalledWith('meters:1', 'meters:2');
  });

  it('deletes every prefix batch across SCAN cursors', async () => {
    const { client, service } = serviceWith({
      scan: jest
        .fn()
        .mockResolvedValueOnce(['7', ['meters:active:a', 'meters:active:b']])
        .mockResolvedValueOnce(['0', ['meters:active:c']]),
    });

    await service.deleteByPrefix('meters:active:');

    expect(client.scan).toHaveBeenNthCalledWith(
      1,
      '0',
      'MATCH',
      'meters:active:*',
      'COUNT',
      100,
    );
    expect(client.scan).toHaveBeenNthCalledWith(
      2,
      '7',
      'MATCH',
      'meters:active:*',
      'COUNT',
      100,
    );
    expect(client.del).toHaveBeenCalledTimes(2);
    expect(client.del).toHaveBeenCalledWith(
      'meters:active:a',
      'meters:active:b',
    );
    expect(client.del).toHaveBeenCalledWith('meters:active:c');
  });

  it('skips the delete when a SCAN batch is empty', async () => {
    const { client, service } = serviceWith({
      scan: jest.fn().mockResolvedValueOnce(['0', []]),
    });

    await service.deleteByPrefix('meters:active:');

    expect(client.del).not.toHaveBeenCalled();
  });

  it('does not throw when invalidation fails, so the write still succeeds', async () => {
    const { service } = serviceWith({
      scan: jest.fn().mockRejectedValue(new Error('down')),
    });

    await expect(
      service.deleteByPrefix('meters:active:'),
    ).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
  });
});
