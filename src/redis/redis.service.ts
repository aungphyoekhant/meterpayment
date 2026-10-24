import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.constants';

/**
 * Cache wrapper around ioredis. Every method is fail-open: a Redis outage is
 * logged and treated as a miss, so callers never need their own try/catch.
 * That contract is for caching only. A lock or rate limit needs a strict
 * method that throws, because silently skipping it skips the guarantee.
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
