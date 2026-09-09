import { Module } from '@nestjs/common';
import { PaymentAccountController } from './payment-account.controller';
import { PaymentAccountService } from './payment-account.service';
import { PrismaModule } from 'src/common/prisma/prisma.module';
import { S3Module } from '../s3/s3.module';

@Module({
  imports: [
    PrismaModule,
    S3Module,
  ],
  controllers: [PaymentAccountController],
  providers: [PaymentAccountService]
})
export class PaymentAccountModule {}
