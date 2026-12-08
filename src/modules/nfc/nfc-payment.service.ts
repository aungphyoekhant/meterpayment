import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from 'generated/prisma/client';
import {
  BillingType,
  BillStatus,
  CardLedgerEntryType,
  CourseEnrollmentStatus,
  MeterStatus,
  NfcCardStatus,
  NfcCardType,
  NfcDeviceType,
  NfcPaymentServiceType,
  NfcPaymentStatus,
  PaymentMethod,
  PaymentStatus,
  Role,
  UserStatus,
} from 'generated/prisma/enums';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { DeviceAuthService } from '../devices/device-auth.service';
import { MeterAccountService } from '../meter-account/meter-account.service';
import { NotificationService } from '../notification/notification.service';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../redis/redis.keys';
import { CardWithUser, NfcCardService } from './nfc-card.service';
import {
  MemberMeterWalletPaymentDto,
  NfcPaymentResultDto,
  SyncTapToPayRequestDto,
  TapToPayRequestDto,
  WalletReconciliationDto,
  WalletReconciliationQueryDto,
} from './dto/nfc-payment.dto';

const LOW_BALANCE_THRESHOLD = new Prisma.Decimal(
  process.env.CARD_WALLET_LOW_BALANCE_THRESHOLD ?? '5000',
);
const TAP_DEDUPE_SECONDS = 5;
const DUPLICATE_TAP_WINDOW_MS = 5_000;
const BUSINESS_DAY_OFFSET = '+06:30';

interface TapInput {
  requestId: string;
  cardIdentifier: string;
  amount: Prisma.Decimal;
  serviceType: NfcPaymentServiceType;
  referenceId: string;
  member?: { cardId: number; userId: number; meterId: number };
}

type CourseTarget = {
  kind: 'COURSE';
  enrollmentId: number;
  courseId: number;
  fee: Prisma.Decimal;
};

type BillTarget = {
  kind: 'BILL';
  billId: number;
  meterId: number;
  amount: Prisma.Decimal;
};

type PrepaidTarget = {
  kind: 'PREPAID';
  meterId: number;
};

type PaymentTarget = CourseTarget | BillTarget | PrepaidTarget;

/** A legitimate wallet rejection, kept apart from unexpected failures. */
class InsufficientFundsError extends Error {
  constructor(readonly balance: Prisma.Decimal) {
    super('Insufficient funds');
  }
}

@Injectable()
export class NfcPaymentService {
  private readonly logger = new Logger(NfcPaymentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly deviceAuth: DeviceAuthService,
    private readonly cardService: NfcCardService,
    private readonly meterAccountService: MeterAccountService,
    private readonly notificationService: NotificationService,
    private readonly redis: RedisService,
  ) {}

  /** One tap from a payment-counter reader. */
  async tap(dto: TapToPayRequestDto): Promise<NfcPaymentResultDto> {
    const device = await this.deviceAuth.verifyAssertion(dto, [
      dto.cardIdentifier,
      dto.amount.toFixed(2),
      dto.serviceType,
      dto.referenceId,
    ]);
    this.assertPaymentDevice(device.deviceType);

    return this.processTap(
      device.id,
      {
        requestId: dto.requestId,
        cardIdentifier: dto.cardIdentifier,
        amount: new Prisma.Decimal(dto.amount),
        serviceType: dto.serviceType,
        referenceId: dto.referenceId,
      },
      true,
    );
  }

  /**
   * Store-and-forward drain for a terminal that queued taps while offline.
   * Each nonce is the transaction's idempotency key, so replaying the queue
   * never charges a wallet twice. One rejected item does not block the rest.
   */
  async sync(dto: SyncTapToPayRequestDto): Promise<NfcPaymentResultDto[]> {
    const device = await this.deviceAuth.verifyAssertion(dto, [
      dto.transactions.map((event) => event.nonce).join(','),
    ]);
    this.assertPaymentDevice(device.deviceType);

    const results: NfcPaymentResultDto[] = [];
    const lastTapByKey = new Map<string, number>();

    for (const event of dto.transactions) {
      const dedupeKey = this.dedupeKey(
        event.cardIdentifier,
        event.serviceType,
        event.referenceId,
        event.amount,
      );
      const tappedAt = Date.parse(event.tappedAt);
      const previousTap = lastTapByKey.get(dedupeKey);

      if (
        previousTap !== undefined &&
        Math.abs(tappedAt - previousTap) <= DUPLICATE_TAP_WINDOW_MS
      ) {
        results.push(
          this.duplicateResult(
            event.serviceType,
            event.referenceId,
            event.amount,
          ),
        );
        continue;
      }
      lastTapByKey.set(dedupeKey, tappedAt);

      try {
        results.push(
          await this.processTap(
            device.id,
            {
              requestId: event.nonce,
              cardIdentifier: event.cardIdentifier,
              amount: new Prisma.Decimal(event.amount),
              serviceType: event.serviceType,
              referenceId: event.referenceId,
            },
            false,
          ),
        );
      } catch (error) {
        results.push(
          this.rejectedResult(
            event.serviceType,
            event.referenceId,
            event.amount,
            error,
          ),
        );
      }
    }

    return results;
  }

  /**
   * Course purchase made from the member's authenticated session rather than
   * a reader tap. The card is resolved from the user, so the frontend cannot
   * spend another card's wallet.
   */
  async payCourseWithWallet(
    userId: number,
    enrollmentId: number,
  ): Promise<NfcPaymentResultDto> {
    const existing = await this.prisma.nfcPaymentTransaction.findFirst({
      where: {
        enrollmentId,
        status: NfcPaymentStatus.SUCCESS,
        serviceType: NfcPaymentServiceType.COURSE,
      },
      orderBy: { createdAt: 'desc' },
    });
    if (existing) return this.toResult(existing, true);

    const card = await this.prisma.nfcCard.findFirst({
      where: {
        userId,
        status: NfcCardStatus.ACTIVE,
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      select: { cardIdentifier: true },
    });
    if (!card) {
      throw new BadRequestException(
        'An active NFC card is required for this payment',
      );
    }

    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: { id: enrollmentId, userId, deletedAt: null },
      include: { course: true },
    });
    if (!enrollment) throw new NotFoundException('Course enrollment not found');
    if (enrollment.status === CourseEnrollmentStatus.ACTIVE) {
      throw new ConflictException('Course enrollment is already active');
    }

    return this.processTap(
      null,
      {
        requestId: randomUUID(),
        cardIdentifier: card.cardIdentifier,
        amount: enrollment.course.fee,
        serviceType: NfcPaymentServiceType.COURSE,
        referenceId: String(enrollment.id),
      },
      false,
    );
  }

  async payMemberBill(
    member: NonNullable<TapInput['member']>,
    billId: number,
    dto: MemberMeterWalletPaymentDto,
  ) {
    const [card, bill] = await Promise.all([
      this.prisma.nfcCard.findFirst({
        where: { id: member.cardId, userId: member.userId, meterId: member.meterId },
        select: { cardIdentifier: true },
      }),
      this.prisma.bill.findFirst({
        where: { id: billId, meterId: member.meterId, deletedAt: null },
        select: { amount: true },
      }),
    ]);
    if (!card || !bill) throw new NotFoundException('Card or bill not found for this meter');
    if (!bill.amount.equals(dto.amount) || !bill.amount.gt(0)) {
      throw new BadRequestException('Refresh your bills to check the amount before paying');
    }
    return this.processTap(null, {
      requestId: `member:${member.cardId}:${member.userId}:${member.meterId}:${billId}:${dto.requestId}`,
      cardIdentifier: card.cardIdentifier,
      amount: bill.amount,
      serviceType: NfcPaymentServiceType.METER_PAYMENT,
      referenceId: String(billId),
      member,
    }, false);
  }

  private async processTap(
    deviceId: number | null,
    input: TapInput,
    debounce: boolean,
  ): Promise<NfcPaymentResultDto> {
    const previous = await this.prisma.nfcPaymentTransaction.findUnique({
      where: { requestId: input.requestId },
    });
    if (previous) return this.toResult(previous, true);

    const card = await this.cardService.resolveActivePaymentCard(
      input.cardIdentifier,
    );
    if (input.member && (
      card.id !== input.member.cardId ||
      card.userId !== input.member.userId ||
      card.meterId !== input.member.meterId
    )) throw new ForbiddenException('Card assignment has changed');
    const target = await this.resolveTarget(card, input);
    const wallet = await this.prisma.cardWallet.upsert({
      where: { cardId: card.id },
      create: { userId: card.userId, cardId: card.id },
      update: {},
    });

    const dedupeKey = this.dedupeKey(
      input.cardIdentifier,
      input.serviceType,
      input.referenceId,
      input.amount,
    );

    if (debounce) {
      const cached = await this.redis.get<NfcPaymentResultDto>(dedupeKey);
      if (cached) return { ...cached, duplicate: true };

      let token = 'redis-unavailable';
      try {
        token =
          (await this.redis.acquireLock(dedupeKey, TAP_DEDUPE_SECONDS)) ??
          'duplicate';
      } catch {
        // Redis is fail-open here; the unique requestId still stops replays.
        token = 'redis-unavailable';
      }
      if (token === 'duplicate') {
        return this.terminalResult({
          status: 'DUPLICATE_TAP',
          success: false,
          serviceType: input.serviceType,
          amount: input.amount,
          referenceId: input.referenceId,
          balanceAfter: wallet.balance,
          message: 'Duplicate tap ignored',
          duplicate: true,
        });
      }
    }

    try {
      const transaction = await this.prisma.$transaction(async (tx) => {
        if (target.kind !== 'COURSE') {
          await tx.$queryRaw`SELECT id FROM "NfcCard" WHERE id = ${card.id} FOR UPDATE`;
          const currentCard = await tx.nfcCard.findFirst({
            where: {
              id: card.id,
              userId: card.userId,
              cardIdentifier: card.cardIdentifier,
              meterId: card.meterId ?? null,
              status: NfcCardStatus.ACTIVE,
              deletedAt: null,
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
              user: { deletedAt: null, status: UserStatus.ACTIVE },
            },
            select: { id: true },
          });
          if (!currentCard) throw new ForbiddenException('Card assignment has changed');
        }
        // Lock the wallet row so two terminals cannot spend the same balance.
        await tx.$queryRaw`SELECT id FROM "CardWallet" WHERE id = ${wallet.id} FOR UPDATE`;
        const current = await tx.cardWallet.findUniqueOrThrow({
          where: { id: wallet.id },
        });
        if (input.member && current.userId !== input.member.userId) {
          throw new ForbiddenException('The wallet holder has changed');
        }
        if (current.balance.lt(input.amount)) {
          throw new InsufficientFundsError(current.balance);
        }

        const debited = await tx.cardWallet.update({
          where: { id: wallet.id },
          data: { balance: { decrement: input.amount } },
        });
        const reference = await this.applyService(tx, card, target, input);

        const created = await tx.nfcPaymentTransaction.create({
          data: {
            requestId: input.requestId,
            status: NfcPaymentStatus.SUCCESS,
            serviceType: input.serviceType,
            amount: input.amount,
            referenceId: input.referenceId,
            balanceAfter: debited.balance,
            cardId: card.id,
            walletId: wallet.id,
            deviceId,
            enrollmentId: reference.enrollmentId,
            paymentId: reference.paymentId,
          },
        });

        await tx.cardWalletLedger.create({
          data: {
            walletId: wallet.id,
            transactionId: created.id,
            entryType: CardLedgerEntryType.DEBIT,
            serviceType: input.serviceType,
            referenceId: input.referenceId,
            amount: input.amount,
            balanceAfter: debited.balance,
            note: `NFC ${input.serviceType} payment ${input.requestId}`,
          },
        });

        return created;
      });

      const result = this.toResult(transaction, false);
      if (target.kind === 'BILL') {
        await Promise.all([
          this.redis.deleteByPrefix(RedisKeys.bills.listPrefix),
          this.redis.delete(RedisKeys.bills.byId(target.billId), RedisKeys.meters.byId(target.meterId)),
        ]).catch(() => this.logger.warn('Failed to clear bill cache after NFC payment'));
      }
      if (debounce) {
        await this.redis.set(dedupeKey, result, TAP_DEDUPE_SECONDS);
      }
      await this.alertLowBalance(card, wallet.id, transaction.balanceAfter);
      return result;
    } catch (error) {
      if (error instanceof InsufficientFundsError) {
        const failed = await this.recordFailure(
          wallet.id,
          deviceId,
          card,
          input,
          error.balance,
          'INSUFFICIENT_FUNDS',
          target.kind === 'COURSE' ? target.enrollmentId : null,
        );
        const result = this.toResult(failed, false);
        if (debounce) {
          await this.redis.set(dedupeKey, result, TAP_DEDUPE_SECONDS);
        }
        return result;
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.nfcPaymentTransaction.findUnique({
          where: { requestId: input.requestId },
        });
        if (existing) return this.toResult(existing, true);
      }

      throw error;
    }
  }

  /** Validates the referenced course enrollment, bill, or prepaid meter. */
  private async resolveTarget(
    card: CardWithUser,
    input: TapInput,
  ): Promise<PaymentTarget> {
    const referenceId = Number(input.referenceId);
    if (!Number.isInteger(referenceId) || referenceId <= 0) {
      throw new BadRequestException(
        'referenceId must be a positive course enrollment, bill, or meter id',
      );
    }

    if (input.serviceType === NfcPaymentServiceType.COURSE) {
      const enrollment = await this.prisma.courseEnrollment.findFirst({
        where: {
          id: referenceId,
          userId: card.userId,
          deletedAt: null,
        },
        include: { course: true },
      });
      if (!enrollment)
        throw new NotFoundException('Course enrollment not found');
      if (enrollment.status !== CourseEnrollmentStatus.PENDING_PAYMENT) {
        throw new BadRequestException(
          'Course enrollment is not awaiting payment',
        );
      }
      if (!input.amount.equals(enrollment.course.fee)) {
        throw new BadRequestException(
          `Course fee must be ${enrollment.course.fee.toFixed(2)}`,
        );
      }
      return {
        kind: 'COURSE',
        enrollmentId: enrollment.id,
        courseId: enrollment.courseId,
        fee: enrollment.course.fee,
      };
    }

    const bill = await this.prisma.bill.findFirst({
      where: {
        id: referenceId,
        deletedAt: null,
        meter: this.meterAccess(card),
      },
      include: { payments: true },
    });
    if (bill) {
      if (
        bill.status === BillStatus.PAID ||
        bill.status === BillStatus.CANCELLED
      ) {
        throw new BadRequestException('This bill is already settled');
      }
      if (
        bill.payments.some(
          (payment) =>
            payment.deletedAt == null &&
            payment.status !== PaymentStatus.REJECTED,
        )
      ) {
        throw new BadRequestException('This bill already has a payment');
      }
      if (!input.amount.equals(bill.amount)) {
        throw new BadRequestException(
          `Bill amount must be ${bill.amount.toFixed(2)}`,
        );
      }
      return {
        kind: 'BILL',
        billId: bill.id,
        meterId: bill.meterId,
        amount: bill.amount,
      };
    }

    if (input.member) throw new NotFoundException('Bill not found for this meter');
    const meter = await this.prisma.meter.findFirst({
      where: {
        id: referenceId,
        AND: [this.meterAccess(card)],
      },
    });
    if (!meter) {
      throw new NotFoundException('Meter or bill reference not found');
    }
    if (meter.billingType !== BillingType.PREPAID) {
      throw new BadRequestException('Use the bill id to pay a postpaid meter');
    }
    return { kind: 'PREPAID', meterId: meter.id };
  }

  /** Applies the course or meter side effect inside the wallet transaction. */
  private async applyService(
    tx: Prisma.TransactionClient,
    card: CardWithUser,
    target: PaymentTarget,
    input: TapInput,
  ): Promise<{ enrollmentId: number | null; paymentId: number | null }> {
    const now = new Date();

    if (target.kind === 'COURSE') {
      await tx.$queryRaw`SELECT id FROM "CourseEnrollment" WHERE id = ${target.enrollmentId} FOR UPDATE`;
      const enrollment = await tx.courseEnrollment.findFirst({
        where: {
          id: target.enrollmentId,
          userId: card.userId,
          status: CourseEnrollmentStatus.PENDING_PAYMENT,
          deletedAt: null,
        },
        include: { course: true },
      });
      if (!enrollment) {
        throw new BadRequestException(
          'Course enrollment is no longer awaiting payment',
        );
      }
      if (!input.amount.equals(enrollment.course.fee)) {
        throw new BadRequestException(
          `Course fee must be ${enrollment.course.fee.toFixed(2)}`,
        );
      }

      await tx.coursePayment.create({
        data: {
          enrollmentId: enrollment.id,
          amount: input.amount,
          paymentMethod: PaymentMethod.NFC,
          receiptNumber: `NFC-${input.requestId}`,
          status: PaymentStatus.APPROVED,
          paidAt: now,
        },
      });
      await tx.courseEnrollment.update({
        where: { id: enrollment.id },
        data: { status: CourseEnrollmentStatus.ACTIVE, enrolledAt: now },
      });
      return { enrollmentId: enrollment.id, paymentId: null };
    }

    if (target.kind === 'BILL') {
      await tx.$queryRaw`SELECT id FROM "Bill" WHERE id = ${target.billId} FOR UPDATE`;
      const bill = await tx.bill.findFirst({
        where: {
          id: target.billId,
          deletedAt: null,
          meter: this.meterAccess(card),
        },
        include: { payments: true },
      });
      if (!bill) throw new NotFoundException('Bill not found');
      if (
        bill.status === BillStatus.PAID ||
        bill.status === BillStatus.CANCELLED
      ) {
        throw new BadRequestException('This bill is already settled');
      }
      if (
        bill.payments.some(
          (payment) =>
            payment.deletedAt == null &&
            payment.status !== PaymentStatus.REJECTED,
        )
      ) {
        throw new BadRequestException('This bill already has a payment');
      }
      if (!input.amount.equals(bill.amount)) {
        throw new BadRequestException(
          `Bill amount must be ${bill.amount.toFixed(2)}`,
        );
      }

      const payment = await tx.payment.create({
        data: {
          billId: bill.id,
          amount: input.amount,
          paymentMethod: PaymentMethod.NFC,
          receiptNumber: `NFC-${input.requestId}`,
          idempotencyKey: `nfc:${input.requestId}`,
          status: PaymentStatus.APPROVED,
          paidAt: now,
        },
      });
      await tx.bill.update({
        where: { id: bill.id },
        data: { status: BillStatus.PAID },
      });
      return { enrollmentId: null, paymentId: payment.id };
    }

    const meter = await tx.meter.findFirst({
      where: {
        id: target.meterId,
        AND: [this.meterAccess(card)],
      },
    });
    if (!meter) throw new NotFoundException('Meter not found');
    if (meter.billingType !== BillingType.PREPAID) {
      throw new BadRequestException('Only prepaid meters can be recharged');
    }

    const account = await tx.meterAccount.upsert({
      where: { meterId: meter.id },
      create: { meterId: meter.id },
      update: {},
    });
    const payment = await tx.payment.create({
      data: {
        meterAccountId: account.id,
        amount: input.amount,
        paymentMethod: PaymentMethod.NFC,
        receiptNumber: `NFC-${input.requestId}`,
        idempotencyKey: `nfc:${input.requestId}`,
        status: PaymentStatus.APPROVED,
        paidAt: now,
      },
    });
    await this.meterAccountService.credit(tx, {
      accountId: account.id,
      amount: input.amount,
      idempotencyKey: `nfc-wallet:${input.requestId}`,
      paymentId: payment.id,
      note: 'NFC card wallet recharge',
    });
    return { enrollmentId: null, paymentId: payment.id };
  }

  private async recordFailure(
    walletId: number,
    deviceId: number | null,
    card: CardWithUser,
    input: TapInput,
    balance: Prisma.Decimal,
    failureCode: string,
    enrollmentId: number | null,
  ) {
    try {
      return await this.prisma.nfcPaymentTransaction.create({
        data: {
          requestId: input.requestId,
          status: NfcPaymentStatus.FAILED,
          failureCode,
          serviceType: input.serviceType,
          amount: input.amount,
          referenceId: input.referenceId,
          balanceAfter: balance,
          cardId: card.id,
          walletId,
          deviceId,
          enrollmentId,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.nfcPaymentTransaction.findUnique({
          where: { requestId: input.requestId },
        });
        if (existing) return existing;
      }
      throw error;
    }
  }

  private meterAccess(card: CardWithUser): Prisma.MeterWhereInput {
    if (card.meterId == null) {
      return {
        userId: card.userId,
        deletedAt: null,
        status: MeterStatus.ACTIVE,
      };
    }
    return {
      id: card.meterId,
      deletedAt: null,
      status: MeterStatus.ACTIVE,
      nfcCards: {
        some: {
          id: card.id,
          userId: card.userId,
          cardType: NfcCardType.CUSTOMER,
          status: NfcCardStatus.ACTIVE,
          deletedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          user: { deletedAt: null, role: Role.MEMBER, status: UserStatus.ACTIVE },
        },
      },
    };
  }

  /** Sends one push notification per successful tap that falls below the threshold. */
  private async alertLowBalance(
    card: CardWithUser,
    walletId: number,
    balance: Prisma.Decimal | null,
  ): Promise<void> {
    if (!balance || !balance.lt(LOW_BALANCE_THRESHOLD)) return;

    try {
      // One alert per wallet per 12 hours, so a low balance cannot spam taps.
      const alertToken = await this.redis.acquireLock(
        `nfc:low-balance:${walletId}`,
        43_200,
      );
      if (!alertToken) return;

      const meter = await this.prisma.meter.findFirst({
        where: this.meterAccess(card),
        select: { id: true },
      });
      if (!meter) return;

      await this.notificationService.createNotification({
        meterId: meter.id,
        title: 'NFC card balance is low',
        message: `Your NFC card balance is ${balance.toFixed(2)} MMK. Top up to avoid a failed tap.`,
      });
    } catch (error) {
      this.logger.warn(
        `Low-balance notification failed for card ${card.id}: ${this.reason(error)}`,
      );
    }
  }

  /**
   * Daily cash-in versus cash-out for owners, plus any wallet whose stored
   * balance no longer matches its append-only ledger.
   */
  async reconcile(
    query: WalletReconciliationQueryDto,
  ): Promise<WalletReconciliationDto> {
    const { date, start, end } = this.businessDay(query.date);

    const [daily, failed, pendingTopUpCount, wallets, ledgerSums] =
      await Promise.all([
        this.prisma.cardWalletLedger.groupBy({
          by: ['entryType'],
          where: { createdAt: { gte: start, lt: end } },
          _sum: { amount: true },
        }),
        this.prisma.nfcPaymentTransaction.aggregate({
          where: {
            status: NfcPaymentStatus.FAILED,
            createdAt: { gte: start, lt: end },
          },
          _count: true,
          _sum: { amount: true },
        }),
        this.prisma.cardTopUpRequest.count({
          where: { status: 'PENDING' },
        }),
        this.prisma.cardWallet.findMany({
          select: { id: true, balance: true },
        }),
        this.prisma.cardWalletLedger.groupBy({
          by: ['walletId', 'entryType'],
          _sum: { amount: true },
        }),
      ]);

    const sumFor = (entryType: CardLedgerEntryType) =>
      daily.find((row) => row.entryType === entryType)?._sum.amount ??
      new Prisma.Decimal(0);

    const totalTopUps = sumFor(CardLedgerEntryType.CREDIT);
    const totalDeductions = sumFor(CardLedgerEntryType.DEBIT);

    const ledgerByWallet = new Map<number, Prisma.Decimal>();
    for (const row of ledgerSums) {
      const current = ledgerByWallet.get(row.walletId) ?? new Prisma.Decimal(0);
      const amount = row._sum.amount ?? new Prisma.Decimal(0);
      ledgerByWallet.set(
        row.walletId,
        row.entryType === CardLedgerEntryType.CREDIT
          ? current.add(amount)
          : current.sub(amount),
      );
    }

    const ledgerDiscrepancies: WalletReconciliationDto['ledgerDiscrepancies'] =
      [];
    let discrepancyTotal = new Prisma.Decimal(0);
    for (const wallet of wallets) {
      const ledgerBalance =
        ledgerByWallet.get(wallet.id) ?? new Prisma.Decimal(0);
      const difference = wallet.balance.sub(ledgerBalance);
      if (difference.isZero()) continue;

      discrepancyTotal = discrepancyTotal.add(difference.abs());
      ledgerDiscrepancies.push({
        walletId: wallet.id,
        storedBalance: wallet.balance.toFixed(2),
        ledgerBalance: ledgerBalance.toFixed(2),
        difference: difference.toFixed(2),
      });
    }

    return {
      date,
      totalTopUps: totalTopUps.toFixed(2),
      totalDeductions: totalDeductions.toFixed(2),
      netFlow: totalTopUps.sub(totalDeductions).toFixed(2),
      failedDeductionCount: failed._count,
      failedDeductionAmount: (
        failed._sum.amount ?? new Prisma.Decimal(0)
      ).toFixed(2),
      pendingTopUpCount,
      ledgerDiscrepancyTotal: discrepancyTotal.toFixed(2),
      ledgerDiscrepancies,
    };
  }

  private businessDay(date?: string) {
    const day =
      date ??
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yangon' }).format(
        new Date(),
      );
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      throw new BadRequestException('date must be formatted as YYYY-MM-DD');
    }

    const start = new Date(`${day}T00:00:00${BUSINESS_DAY_OFFSET}`);
    if (Number.isNaN(start.getTime())) {
      throw new BadRequestException('date must be a valid calendar date');
    }

    return {
      date: day,
      start,
      end: new Date(start.getTime() + 86_400_000),
    };
  }

  private assertPaymentDevice(deviceType: NfcDeviceType) {
    if (deviceType !== NfcDeviceType.PAYMENT_COUNTER) {
      throw new ForbiddenException(
        'Device is not authorized for payment scans',
      );
    }
  }

  private dedupeKey(
    cardIdentifier: string,
    serviceType: NfcPaymentServiceType,
    referenceId: string,
    amount: number | Prisma.Decimal,
  ) {
    return `nfc:tap:${cardIdentifier}:${serviceType}:${referenceId}:${new Prisma.Decimal(amount).toFixed(2)}`;
  }

  private duplicateResult(
    serviceType: NfcPaymentServiceType,
    referenceId: string,
    amount: number,
  ): NfcPaymentResultDto {
    return this.terminalResult({
      status: 'DUPLICATE_TAP',
      success: false,
      serviceType,
      amount: new Prisma.Decimal(amount),
      referenceId,
      balanceAfter: null,
      message: 'Duplicate tap ignored',
      duplicate: true,
    });
  }

  private rejectedResult(
    serviceType: NfcPaymentServiceType,
    referenceId: string,
    amount: number,
    error: unknown,
  ): NfcPaymentResultDto {
    return this.terminalResult({
      status: 'REJECTED',
      success: false,
      serviceType,
      amount: new Prisma.Decimal(amount),
      referenceId,
      balanceAfter: null,
      message:
        error instanceof HttpException
          ? error.message
          : 'Payment could not be processed',
      duplicate: false,
    });
  }

  private toResult(
    transaction: {
      id: number;
      status: NfcPaymentStatus;
      failureCode: string | null;
      serviceType: NfcPaymentServiceType;
      amount: Prisma.Decimal;
      referenceId: string;
      balanceAfter: Prisma.Decimal | null;
    },
    duplicate: boolean,
  ): NfcPaymentResultDto {
    return this.terminalResult({
      status:
        transaction.status === NfcPaymentStatus.SUCCESS
          ? 'SUCCESS'
          : (transaction.failureCode ?? 'FAILED'),
      success: transaction.status === NfcPaymentStatus.SUCCESS,
      transactionId: transaction.id,
      serviceType: transaction.serviceType,
      amount: transaction.amount,
      referenceId: transaction.referenceId,
      balanceAfter: transaction.balanceAfter,
      message:
        transaction.status === NfcPaymentStatus.SUCCESS
          ? 'Payment successful'
          : 'Insufficient funds',
      duplicate,
    });
  }

  private terminalResult(input: {
    status: string;
    success: boolean;
    transactionId?: number | null;
    serviceType: NfcPaymentServiceType;
    amount: Prisma.Decimal;
    referenceId: string;
    balanceAfter: Prisma.Decimal | null;
    message: string;
    duplicate: boolean;
  }): NfcPaymentResultDto {
    return {
      status: input.status,
      success: input.success,
      transactionId: input.transactionId ?? null,
      serviceType: input.serviceType,
      amount: input.amount.toFixed(2),
      referenceId: input.referenceId,
      balanceAfter: input.balanceAfter?.toFixed(2) ?? null,
      lowBalance:
        input.balanceAfter !== null &&
        input.balanceAfter.lt(LOW_BALANCE_THRESHOLD),
      message: input.message,
      duplicate: input.duplicate,
    };
  }

  private reason(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
