import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './common/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { MetersModule } from './modules/meters/meters.module';
import { ReadingsModule } from './modules/readings/readings.module';
import { BillsModule } from './modules/bills/bills.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CloudOpsModule } from '@aungphyokhant/cloudops-nest-sdk';
import s3Config from './config/s3.config';
import { S3Module } from './modules/s3/s3.module';
import { PaymentAccountModule } from './modules/payment-account/payment-account.module';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { Redis } from 'ioredis';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { NotificationModule } from './modules/notification/notification.module';
import { RolesGuard } from './modules/auth/guards/roles.guard';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { RedisModule } from './modules/redis/redis.module';
import { DevicesModule } from './modules/devices/devices.module';
import { NfcModule } from './modules/nfc/nfc.module';
import { MeterAccountModule } from './modules/meter-account/meter-account.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { CoursesModule } from './modules/courses/courses.module';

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
    CloudOpsModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        serverUrl: config.getOrThrow<string>('CLOUDOPS_URL'),
        apiKey: config.getOrThrow<string>('CLOUDOPS_API_KEY'),
      }),
    }),
    S3Module,
    PaymentAccountModule,
    DevicesModule,
    NfcModule,
    MeterAccountModule,
    AttendanceModule,
    CoursesModule,
    // ThrottlerModule.forRoot({
    //   throttlers: [
    //     {
    //       name: 'default',
    //       ttl: 10000,
    //       limit: 20,
    //     },
    //   ],

    //   storage: new ThrottlerStorageRedisService(
    //     new Redis({
    //       host: process.env.REDIS_HOST || 'localhost',
    //       port: Number(process.env.REDIS_PORT) || 6379,
    //       db: Number(process.env.REDIS_DB) || 0,
    //     }),
    //   ),
    // }),
    ScheduleModule.forRoot(),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // {
    //   provide: APP_GUARD,
    //   useClass: ThrottlerGuard,
    // },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware, LoggerMiddleware).forRoutes('*');
  }
}
