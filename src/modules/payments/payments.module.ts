import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PrismaModule } from 'src/common/prisma/prisma.module';
import { S3Module } from '../s3/s3.module';
import { NotificationModule } from '../notification/notification.module';
import { MeterAccountModule } from '../meter-account/meter-account.module';

@Module({
  imports: [PrismaModule, S3Module, NotificationModule, MeterAccountModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
