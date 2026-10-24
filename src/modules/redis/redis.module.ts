import { Module, Global } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.constants';
import { RedisService } from './redis.service';
import { RateLimiterService } from './rate-limiter.service';

// Global: importing this once in AppModule is enough. Feature modules inject
// RedisService or RateLimiterService directly and must not import RedisModule.
@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: () => {
        return new Redis({
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379'),
          db: Number(process.env.REDIS_DB) || 0,
          // password: process.env.REDIS_PASSWORD,
        });
      },
    },
    RedisService,
    RateLimiterService,
  ],
  exports: [REDIS_CLIENT, RedisService, RateLimiterService],
})
export class RedisModule {}
