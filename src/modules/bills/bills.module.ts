import { Module } from '@nestjs/common';
import { BillsController } from './bills.controller';
import { BillsService } from './bills.service';
import { PrismaModule } from 'src/common/prisma/prisma.module';
import { BillCronService } from './bill-cron.service';
import { MeterAccountModule } from '../meter-account/meter-account.module';
import { BillBatchController } from './bill-batch.controller';
import { BillBatchService } from './bill-batch.service';
import { ReadingsModule } from '../readings/readings.module';

@Module({
  imports: [PrismaModule, MeterAccountModule, ReadingsModule],
  controllers: [BillsController, BillBatchController],
  providers: [BillsService, BillCronService, BillBatchService],
  exports: [BillsService],
})
export class BillsModule {}
