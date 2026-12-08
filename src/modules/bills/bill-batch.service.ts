import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Meter, Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { ReadingsService } from '../readings/readings.service';
import { BillsService } from './bills.service';
import {
  billPeriodBounds,
  requiresPostpaidBillReview,
} from './bill-review-mode';
import { IssueBillBatchDto, PreviewBillBatchDto } from './dto/bill-batch.dto';

type Reading = Awaited<
  ReturnType<ReadingsService['findLatestForMeters']>
>[number];
type PilotMeter = Pick<Meter, 'id' | 'meterNumber' | 'memberName'>;

function requireReviewMode() {
  if (!requiresPostpaidBillReview()) {
    throw new ConflictException('Postpaid bill review mode is disabled');
  }
}

@Injectable()
export class BillBatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bills: BillsService,
    private readonly readings: ReadingsService,
  ) {}

  preview(ownerId: number, dto: PreviewBillBatchDto) {
    requireReviewMode();
    return this.prisma.$transaction((tx) => this.snapshot(tx, ownerId, dto), {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    });
  }

  async issue(ownerId: number, dto: IssueBillBatchDto) {
    requireReviewMode();
    const issued = await this.prisma.$transaction(async (tx) => {
      const preview = await this.snapshot(tx, ownerId, dto, true);
      if (dto.previewToken !== preview.previewToken) {
        throw new ConflictException(
          'The batch has changed. Refresh the preview before issuing bills.',
        );
      }
      const rows = preview.rows.filter((row) => row.status === 'READY');
      if (!rows.length) {
        throw new BadRequestException('There are no bills ready to issue');
      }
      return tx.bill.createManyAndReturn({
        data: rows.map((row) => ({
          meterId: row.meterId,
          billingPeriod: dto.period,
          readingId: row.current.id,
          previousReading: row.opening.reading,
          currentReading: row.current.reading,
          usage: row.usage,
          unitPrice: dto.unitPrice,
          amount: row.amount,
          dueDate: new Date(dto.dueDate),
        })),
        select: { id: true, meterId: true },
      });
    });

    await this.bills.clearBillCache(issued.map(({ meterId }) => meterId));
    return { issued };
  }

  private async snapshot(
    tx: Prisma.TransactionClient,
    ownerId: number,
    { period, unitPrice, dueDate }: PreviewBillBatchDto,
    lockMeters = false,
  ) {
    const { start, end } = billPeriodBounds(period);
    const price = new Prisma.Decimal(unitPrice);
    // Review mode serves a dedicated single-site deployment.
    // Reading writes and single bill creation acquire the same meter lock.
    const meters = await tx.$queryRaw<PilotMeter[]>`
      SELECT id, "meterNumber", "memberName" FROM "Meter"
      WHERE "billingType" = 'POSTPAID' AND "status" = 'ACTIVE' AND "deletedAt" IS NULL
      ORDER BY id ${lockMeters ? Prisma.sql`FOR UPDATE` : Prisma.empty}
    `;
    const meterIds = meters.map(({ id }) => id);
    const [openings, currentReadings, existingBills, issuedInPeriod] =
      await Promise.all([
        this.readings.findLatestForMeters(tx, meterIds, { lt: start }),
        this.readings.findLatestForMeters(tx, meterIds, {
          gte: start,
          lt: end,
        }),
        tx.bill.findMany({
          where: {
            meterId: { in: meterIds },
            OR: [
              { billingPeriod: period },
              { reading: { readingDate: { gte: start } } },
            ],
          },
          select: {
            meterId: true,
            billingPeriod: true,
            previousReading: true,
            reading: { select: { readingDate: true } },
          },
        }),
        tx.bill.findFirst({
          where: { billingPeriod: period },
          select: { unitPrice: true, dueDate: true },
        }),
      ]);
    if (
      issuedInPeriod &&
      (!issuedInPeriod.unitPrice.eq(price) ||
        issuedInPeriod.dueDate.getTime() !== new Date(dueDate).getTime())
    ) {
      throw new BadRequestException(
        'Use the unit price and due date already issued for this period',
      );
    }

    const openingByMeter = new Map(
      openings.map((reading) => [reading.meterId, reading]),
    );
    const currentByMeter = new Map(
      currentReadings.map((reading) => [reading.meterId, reading]),
    );
    const billedMeters = new Set<number>();
    for (const bill of existingBills) {
      const current = currentByMeter.get(bill.meterId);
      if (
        bill.billingPeriod === period ||
        bill.reading.readingDate < end ||
        (current && bill.previousReading.lt(current.reading))
      ) {
        billedMeters.add(bill.meterId);
      }
    }
    const readingDetails = (reading: Reading) => ({
      id: reading.id,
      reading: reading.reading.toString(),
      date: reading.readingDate.toISOString(),
    });

    const rows = meters.map(({ id: meterId, ...meter }) => {
      const opening = openingByMeter.get(meterId);
      const current = currentByMeter.get(meterId);
      const details = {
        meterId,
        ...meter,
        opening: opening ? readingDetails(opening) : null,
        current: current ? readingDetails(current) : null,
      };
      if (billedMeters.has(meterId)) {
        return {
          ...details,
          status: 'SKIPPED' as const,
          reason: 'Usage already billed for this period or a later reading',
        };
      }
      if (!opening || !current) {
        return {
          ...details,
          status: 'SKIPPED' as const,
          reason: !opening
            ? 'Missing opening reading'
            : 'Missing reading in this period',
        };
      }
      const usage = current.reading.sub(opening.reading);
      const amount = usage.mul(price).toDecimalPlaces(2);
      if (
        opening.reading.lt(0) ||
        current.reading.lt(0) ||
        usage.lt(0) ||
        amount.gt('9999999999.99')
      ) {
        return {
          ...details,
          status: 'SKIPPED' as const,
          reason: 'Invalid usage or bill amount',
        };
      }
      return {
        ...details,
        opening: readingDetails(opening),
        current: readingDetails(current),
        status: 'READY' as const,
        usage: usage.toString(),
        amount: amount.toFixed(2),
      };
    });
    const previewToken = createHash('sha256')
      .update(
        JSON.stringify({
          ownerId,
          period,
          unitPrice: price.toFixed(2),
          dueDate,
          rows,
        }),
      )
      .digest('hex');
    return { rows, previewToken };
  }
}
