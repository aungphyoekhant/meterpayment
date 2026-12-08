import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma, BillingType } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { MeterAccountService } from '../meter-account/meter-account.service';
import { BillsService } from './bills.service';
import { requiresPostpaidBillReview } from './bill-review-mode';

const MONTHLY_UNIT_PRICE = 150;

@Injectable()
export class BillCronService {
  private readonly logger = new Logger(BillCronService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly billsService: BillsService,
    private readonly meterAccountService: MeterAccountService,
  ) {}

  @Cron('0 0 1 * *')
  async handleMonthlyBillCreation() {
    const meters = await this.prisma.meter.findMany({
      where: { deletedAt: null },
      select: { id: true, billingType: true },
    });
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 30);

    for (const meter of meters) {
      try {
        const prepaid = meter.billingType === BillingType.PREPAID;
        if (!prepaid && requiresPostpaidBillReview()) continue;
        const readings = await this.prisma.meterReading.findMany({
          where: {
            meterId: meter.id,
            deletedAt: null,
            ...(prepaid ? { ledgerEntry: null } : { bill: null }),
          },
          orderBy: { readingDate: 'asc' },
          select: { id: true },
        });

        for (const reading of readings) {
          const charge = {
            meterId: meter.id,
            readingId: reading.id,
            unitPrice: MONTHLY_UNIT_PRICE,
          };
          try {
            if (prepaid) {
              await this.meterAccountService.chargeReading(charge);
            } else {
              await this.billsService.createBill({ ...charge, dueDate });
            }
          } catch (error) {
            if (
              error instanceof Prisma.PrismaClientKnownRequestError &&
              error.code === 'P2002'
            ) {
              continue;
            }
            if (!(error instanceof BadRequestException)) throw error;
            this.logger.warn(
              `Reading ${reading.id} could not be billed: ${error.message}`,
            );
          }
        }
      } catch (error) {
        this.logger.error(
          `Monthly billing failed for meter ${meter.id}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }
}
