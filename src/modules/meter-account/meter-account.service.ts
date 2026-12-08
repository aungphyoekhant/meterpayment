import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AccountLedger, Prisma } from 'generated/prisma/client';
import { BillingType, LedgerEntryType } from 'generated/prisma/enums';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { NotificationService } from '../notification/notification.service';
import {
  LedgerEntryResponseDto,
  MeterAccountResponseDto,
} from './dto/meter-account-response.dto';

export interface ChargeReadingInput {
  meterId: number;
  readingId: number;
  unitPrice: number;
}

export interface CreditInput {
  accountId: number;
  amount: Prisma.Decimal;
  idempotencyKey: string;
  paymentId?: number;
  note?: string;
}

@Injectable()
export class MeterAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  /** Opens (or returns) the account of a prepaid meter. */
  async openAccount(meterId: number): Promise<MeterAccountResponseDto> {
    const meter = await this.prisma.meter.findFirst({
      where: { id: meterId, deletedAt: null },
    });

    if (!meter) {
      throw new NotFoundException('Meter not found');
    }

    if (meter.billingType !== BillingType.PREPAID) {
      throw new BadRequestException('Only prepaid meters have a meter account');
    }

    const account = await this.prisma.meterAccount.upsert({
      where: { meterId },
      create: { meterId },
      update: {},
    });

    return {
      id: account.id,
      meterId: account.meterId,
      balance: account.balance.toFixed(2),
    };
  }

  async getAccount(meterId: number): Promise<MeterAccountResponseDto> {
    const account = await this.prisma.meterAccount.findFirst({
      where: { meterId, deletedAt: null },
    });

    if (!account) {
      throw new NotFoundException('This meter has no meter account yet');
    }

    return {
      id: account.id,
      meterId: account.meterId,
      balance: account.balance.toFixed(2),
    };
  }

  /** Newest ledger entries of one meter's account. The ledger is append-only,
   * so it is paginated here instead of through the soft-delete-aware helper. */
  async getLedger(meterId: number, dto: PaginationDto) {
    const account = await this.prisma.meterAccount.findFirst({
      where: { meterId, deletedAt: null },
    });

    if (!account) {
      throw new NotFoundException('This meter has no meter account yet');
    }

    const page = Number(dto.page) || 1;
    const limit = Number(dto.limit) || 10;
    const where = { accountId: account.id };

    const [entries, total] = await Promise.all([
      this.prisma.accountLedger.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.accountLedger.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: entries.map((entry) => this.toLedgerResponse(entry)),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Adds money inside the caller's transaction so payment and credit commit
   * together. A repeated idempotencyKey returns the first entry untouched.
   */
  async credit(
    tx: Prisma.TransactionClient,
    input: CreditInput,
  ): Promise<AccountLedger> {
    const existing = await tx.accountLedger.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });

    if (existing) {
      return existing;
    }

    // Increment in the database so two concurrent credits cannot lose money.
    const account = await tx.meterAccount.update({
      where: { id: input.accountId },
      data: { balance: { increment: input.amount } },
    });

    return tx.accountLedger.create({
      data: {
        accountId: input.accountId,
        entryType: LedgerEntryType.CREDIT,
        amount: input.amount,
        balanceAfter: account.balance,
        idempotencyKey: input.idempotencyKey,
        paymentId: input.paymentId,
        note: input.note,
      },
    });
  }

  /**
   * Charges one reading against the prepaid account. The debit is always
   * recorded; the balance may go negative as debt (ADR-0002). The readingId
   * unique constraint makes re-running the same reading a no-op.
   */
  async chargeReading(input: ChargeReadingInput): Promise<AccountLedger> {
    let result: {
      ledger: AccountLedger;
      meterNumber: string | null;
      charged: boolean;
    };

    try {
      result = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Meter" WHERE id = ${input.meterId} FOR UPDATE`;
        const existing = await tx.accountLedger.findUnique({
          where: { readingId: input.readingId },
        });

        if (existing) {
          return { ledger: existing, meterNumber: null, charged: false };
        }

        const reading = await tx.meterReading.findFirst({
          where: { id: input.readingId, deletedAt: null },
        });

        if (!reading) {
          throw new NotFoundException('Meter reading not found');
        }

        if (reading.meterId !== input.meterId) {
          throw new BadRequestException(
            'Reading does not belong to this meter',
          );
        }

        const meter = await tx.meter.findFirst({
          where: { id: input.meterId, deletedAt: null },
        });

        if (!meter) {
          throw new NotFoundException('Meter not found');
        }

        if (meter.billingType !== BillingType.PREPAID) {
          throw new BadRequestException('Only prepaid meters are charged here');
        }

        const previousReading = await tx.meterReading.findFirst({
          where: {
            meterId: input.meterId,
            readingDate: { lt: reading.readingDate },
            deletedAt: null,
          },
          orderBy: [{ reading: 'desc' }, { readingDate: 'desc' }],
        });

        const usage = new Prisma.Decimal(reading.reading).sub(
          previousReading?.reading ?? 0,
        );
        if (usage.lt(0)) {
          throw new BadRequestException(
            'Meter reading is lower than the previous reading',
          );
        }
        const amount = usage.mul(input.unitPrice).toDecimalPlaces(2);

        const account = await tx.meterAccount.upsert({
          where: { meterId: input.meterId },
          create: { meterId: input.meterId },
          update: {},
        });

        const updated = await tx.meterAccount.update({
          where: { id: account.id },
          data: { balance: { decrement: amount } },
        });

        const ledger = await tx.accountLedger.create({
          data: {
            accountId: account.id,
            entryType: LedgerEntryType.DEBIT,
            amount,
            balanceAfter: updated.balance,
            idempotencyKey: `reading:${input.readingId}`,
            readingId: input.readingId,
            note: `Usage ${usage.toFixed(3)} units @ ${input.unitPrice}`,
          },
        });

        return { ledger, meterNumber: meter.meterNumber, charged: true };
      });
    } catch (error) {
      // A concurrent run already charged this reading; its entry is the truth.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.accountLedger.findUnique({
          where: { readingId: input.readingId },
        });

        if (existing) {
          return existing;
        }
      }

      throw error;
    }

    if (result.charged && result.ledger.balanceAfter.isNegative()) {
      await this.notificationService.createNotification({
        meterId: input.meterId,
        title: 'လက်ကျန်ငွေ မလုံလောက်တော့ပါ',
        message: `သင့်မီတာ ${result.meterNumber} ၏ လက်ကျန်ငွေ ${result.ledger.balanceAfter.toFixed(2)} ဖြစ်နေပါသည်။ ကျေးဇူးပြု၍ ငွေဖြည့်သွင်းပါ။`,
      });
    }

    return result.ledger;
  }

  private toLedgerResponse(entry: AccountLedger): LedgerEntryResponseDto {
    return {
      id: entry.id,
      accountId: entry.accountId,
      entryType: entry.entryType,
      amount: entry.amount.toFixed(2),
      balanceAfter: entry.balanceAfter.toFixed(2),
      paymentId: entry.paymentId,
      readingId: entry.readingId,
      note: entry.note,
      createdAt: entry.createdAt,
    };
  }
}
