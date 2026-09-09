import { Module } from '@nestjs/common';
import { BillsController } from './bills.controller';
import { BillsService } from './bills.service';
import { PrismaModule } from 'src/common/prisma/prisma.module';
import { BillCronService } from './bill-cron.service';

@Module({
  imports : [
    PrismaModule,
  ],
  controllers: [
    BillsController
  ],
  providers: [
    BillsService,
    BillCronService,
  ],
  exports: [
    BillsService,
  ]
})
export class BillsModule {}
