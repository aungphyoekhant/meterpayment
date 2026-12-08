import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/common/prisma/prisma.module';
import { NotificationModule } from '../notification/notification.module';
import { MeterAccountController } from './meter-account.controller';
import { MeterAccountService } from './meter-account.service';

@Module({
  imports: [PrismaModule, NotificationModule],
  controllers: [MeterAccountController],
  providers: [MeterAccountService],
  exports: [MeterAccountService],
})
export class MeterAccountModule {}
