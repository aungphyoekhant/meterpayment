import { Inject, Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.constants';
import { RedisKeys } from './redis.keys';

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
};

@Injectable()
export class RateLimiterService {
  private readonly logger = new Logger(RateLimiterService.name);

  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {}

  /**
   * Fixed-window counter: the first hit starts the window, each later hit
   * increments it. Fails open, so a Redis outage cannot lock users out.
   *
   * shortcut: INCR then EXPIRE is two commands, so a crash between them can
   * leave a counter with no TTL. Move to a Lua script if that window matters.
   */
  async consume(
    scope: string,
    subject: string | number,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    const key = RedisKeys.rateLimit(scope, subject);

    try {
      const count = await this.client.incr(key);
      if (count === 1) {
        await this.client.expire(key, windowSeconds);
      }
      const ttl = await this.client.ttl(key);

      return {
        allowed: count <= limit,
        limit,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds: ttl > 0 ? ttl : windowSeconds,
      };
    } catch (error) {
      this.logger.error(`Rate limit ${scope} failed: ${this.reason(error)}`);
      return { allowed: true, limit, remaining: limit, retryAfterSeconds: 0 };
    }
  }

  private reason(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
