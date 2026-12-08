import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/common/prisma/prisma.module';
import { DevicesModule } from '../devices/devices.module';
import { PaymentsModule } from '../payments/payments.module';
import { NfcController } from './nfc.controller';
import { NfcService } from './nfc.service';
import { NfcCardService } from './nfc-card.service';
import { CardWalletService } from './card-wallet.service';
import { NfcPaymentService } from './nfc-payment.service';
import { S3Module } from '../s3/s3.module';
import { MeterAccountModule } from '../meter-account/meter-account.module';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [
    PrismaModule,
    DevicesModule,
    PaymentsModule,
    S3Module,
    MeterAccountModule,
    NotificationModule,
  ],
  controllers: [NfcController],
  providers: [NfcService, NfcCardService, CardWalletService, NfcPaymentService],
  exports: [NfcCardService, NfcPaymentService],
})
export class NfcModule {}
