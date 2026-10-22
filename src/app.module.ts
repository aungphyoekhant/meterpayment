import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './common/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { MetersModule } from './modules/meters/meters.module';
import { ReadingsModule } from './modules/readings/readings.module';
import { BillsModule } from './modules/bills/bills.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ConfigModule } from '@nestjs/config';
import s3Config from './config/s3.config';
import { S3Module } from './modules/s3/s3.module';
import { PaymentAccountModule } from './modules/payment-account/payment-account.module';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { Redis } from 'ioredis';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { NotificationModule } from './modules/notification/notification.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { TransformInterceptor } from './common/interceptor/transform.interceptor';
import { RedisModule } from './redis/redis.module';


@Module({
  imports: [ 
    PrismaModule, 
    RedisModule,
    AuthModule, 
    MetersModule, 
    ReadingsModule, 
    BillsModule, 
    PaymentsModule,
    NotificationModule,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [s3Config],
    }),
    S3Module,
    PaymentAccountModule,
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name : 'default',
          ttl : 10000,
          limit : 10,

        }
      ],

      storage: new ThrottlerStorageRedisService(
        new Redis({
          host: process.env.REDIS_HOST || 'localhost',
          port: Number(process.env.REDIS_PORT) || 6379, 
          db: Number(process.env.REDIS_DB) || 0,
        }),
      ),

    }),
    ScheduleModule.forRoot(),
  ],
  controllers: [AppController],
  providers: [AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(RequestIdMiddleware,LoggerMiddleware )
      .forRoutes('*');
  }
}
