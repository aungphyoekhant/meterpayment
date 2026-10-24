import { randomUUID } from 'crypto';
import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.constants';

// Compare-and-delete: only the holder of the token may release the lock.
const RELEASE_LOCK = `
if redis.call('get', KEYS[1]) == ARGV[1] then
  return redis.call('del', KEYS[1])
else
  return 0
end`;

/**
 * Cache wrapper around ioredis. The cache methods (get, set, delete,
 * deleteByPrefix) are fail-open: a Redis outage is logged and treated as a
 * miss. The lock methods (acquireLock, releaseLock) are strict, because
 * silently skipping a lock means two payments can process the same bill.
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {}

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await this.client.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch (error) {
      this.logger.warn(`GET ${key} failed: ${this.reason(error)}`);
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    try {
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (error) {
      this.logger.warn(`SET ${key} failed: ${this.reason(error)}`);
    }
  }

  async delete(...keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    try {
      await this.client.del(...keys);
    } catch (error) {
      this.logger.warn(`DEL ${keys.join(', ')} failed: ${this.reason(error)}`);
    }
  }

  /**
   * Takes a lock for ttlSeconds and returns its release token, or null when
   * someone else holds it. Throws when Redis is unreachable: the caller must
   * not proceed without the guarantee.
   */
  async acquireLock(key: string, ttlSeconds: number): Promise<string | null> {
    const token = randomUUID();
    const acquired = await this.client.set(key, token, 'EX', ttlSeconds, 'NX');
    return acquired ? token : null;
  }

  /** Releases a lock only if this caller still owns it. Expiry is the fallback. */
  async releaseLock(key: string, token: string): Promise<void> {
    try {
      await this.client.eval(RELEASE_LOCK, 1, key, token);
    } catch (error) {
      this.logger.error(`RELEASE ${key} failed: ${this.reason(error)}`);
    }
  }

  /**
   * Deletes every key under a prefix in cursor batches. SCAN never blocks the server; KEYS does.
   * A failure is logged at error level and swallowed: the write that triggered
   * it already succeeded, so stale reads until the TTL are better than a 500.
   */
  async deleteByPrefix(prefix: string): Promise<void> {
    let cursor = '0';
    try {
      do {
        const [next, keys] = await this.client.scan(
          cursor,
          'MATCH',
          `${prefix}*`,
          'COUNT',
          100,
        );
        cursor = next;
        if (keys.length > 0) {
          await this.client.del(...keys);
        }
      } while (cursor !== '0');
    } catch (error) {
      this.logger.error(`SCAN ${prefix}* failed: ${this.reason(error)}`);
    }
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  private reason(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
