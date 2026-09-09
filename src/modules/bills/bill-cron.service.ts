import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { BillsService } from './bills.service';

@Injectable()
export class BillCronService {
  private readonly logger = new Logger(BillCronService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly billsService: BillsService,
  ) {}

  @Cron('0 0 1 * *')
  async handleMonthlyBillCreation() {
    this.logger.log('Running automated monthly bill generation...');

    try {
      const meters = await this.prisma.meter.findMany({
        include: {
          readings: {
            orderBy: {
              readingDate: 'desc',
            },
            take: 1,
          },
        },
      });

      for (const meter of meters) {
        const latestReading = meter.readings[0];

        if (!latestReading) {
          continue;
        }

        const existingBill = await this.prisma.bill.findUnique({
          where: {
            readingId: latestReading.id,
          },
        });

        if (existingBill) {
          this.logger.log(
            `Bill already exists for readingId: ${latestReading.id}`,
          );
          continue;
        }

        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 30);

        await this.billsService.createBill({
          meterId: meter.id,
          readingId: latestReading.id,
          unitPrice: 150,
          dueDate,
        });

        this.logger.log(
          `Bill created for meterId: ${meter.id}, readingId: ${latestReading.id}`,
        );
      }

      this.logger.log('Monthly bills generated successfully via Cron.');
    } catch (error) {
      this.logger.error(
        'Failed to generate automated monthly bills',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
