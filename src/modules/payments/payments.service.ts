import {
  Injectable,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { Payment, Prisma } from 'generated/prisma/client';
import { CreatePaymentDto } from './dto/create-payment.dto';
import {
  ConfirmCounterPaymentDto,
  CounterPaymentResponseDto,
} from './dto/counter-payment.dto';
import { S3Service } from '../s3/s3.service';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import {
  BillStatus,
  BillingType,
  MeterStatus,
  PaymentMethod,
  PaymentStatus,
} from 'generated/prisma/enums';
import { NotificationService } from '../notification/notification.service';
import { MeterAccountService } from '../meter-account/meter-account.service';
import { PAYMENT_LOCK_TTL_SECONDS } from 'src/modules/redis/redis.constants';
import { RedisKeys } from 'src/modules/redis/redis.keys';
import { RedisService } from 'src/modules/redis/redis.service';
import { RateLimiterService } from 'src/modules/redis/rate-limiter.service';
import { v4 as uuidv4 } from 'uuid';

const PAYMENT_ATTEMPTS_PER_MINUTE = 5;

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3Service: S3Service,
    private readonly notificationService: NotificationService,
    private readonly meterAccountService: MeterAccountService,
    private readonly redis: RedisService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  async createPayment(
    dto: CreatePaymentDto,
    file: Express.Multer.File,
    memberMeterId?: number,
  ) {
    const existing = await this.prisma.payment.findUnique({
      where: { idempotencyKey: dto.idempotencyKey },
      include: { bill: { select: { meterId: true } } },
    });
    if (existing) {
      if (existing.deletedAt) {
        throw new ConflictException('This idempotency key belongs to a deleted payment');
      }
      if (
        existing.billId !== dto.billId ||
        existing.paymentMethod !== dto.paymentMethod ||
        existing.receiptNumber !== dto.receiptNumber ||
        (memberMeterId !== undefined && existing.bill?.meterId !== memberMeterId)
      ) {
        throw new ConflictException(
          'Idempotency key already used for a different payment',
        );
      }
      return existing;
    }

    if (memberMeterId !== undefined) {
      const bill = await this.prisma.bill.findFirst({
        where: { id: dto.billId, meterId: memberMeterId, deletedAt: null },
        select: { meterId: true },
      });
      if (bill?.meterId !== memberMeterId)
        throw new NotFoundException('Bill not found');
    }
    const rate = await this.rateLimiter.consume(
      'payments',
      dto.billId,
      PAYMENT_ATTEMPTS_PER_MINUTE,
      60,
    );

    if (!rate.allowed) {
      throw new HttpException(
        'Too many payment attempts for this bill',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Avoid doing the receipt upload twice for concurrent submissions.
    const lockKey = RedisKeys.paymentLock(dto.billId);
    let lockToken: string | null;

    try {
      lockToken = await this.redis.acquireLock(
        lockKey,
        PAYMENT_LOCK_TTL_SECONDS,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Payment service is temporarily unavailable',
      );
    }

    if (!lockToken) {
      throw new ConflictException(
        'This bill already has a payment in progress',
      );
    }

    try {
      await this.getPayableBill(this.prisma, dto.billId, memberMeterId);

      let imageKey: string | null = null;

      if (file) {
        imageKey = await this.s3Service.uploadFile(file, 'payments');
      }

      if (!imageKey) {
        throw new InternalServerErrorException('Failed to upload file to S3');
      }

      let payment: Payment;
      let bill: Awaited<ReturnType<PaymentsService['lockPayableBill']>>;
      try {
        ({ payment, bill } = await this.prisma.$transaction(async (tx) => {
          const bill = await this.lockPayableBill(tx, dto.billId, memberMeterId);
          const payment = await tx.payment.create({
            data: {
              billId: bill.id,
              amount: bill.amount,
              paymentMethod: dto.paymentMethod,
              receiptNumber: dto.receiptNumber,
              idempotencyKey: dto.idempotencyKey,
              transactionImage: imageKey,
              status: PaymentStatus.PENDING,
            },
          });
          return { payment, bill };
        }));
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          const retry = await this.prisma.payment.findUnique({
            where: { idempotencyKey: dto.idempotencyKey },
            include: { bill: { select: { meterId: true } } },
          });
          if (retry) {
            if (
              retry.billId !== dto.billId ||
              retry.paymentMethod !== dto.paymentMethod ||
              retry.receiptNumber !== dto.receiptNumber ||
              (memberMeterId !== undefined && retry.bill?.meterId !== memberMeterId)
            ) {
              throw new ConflictException(
                'Idempotency key already used for a different payment',
              );
            }
            return retry;
          }
        }
        throw error;
      }

      await this.clearPaymentCaches(bill.id, bill.meterId);

      return payment;
    } finally {
      await this.redis.releaseLock(lockKey, lockToken);
    }
  }

  async getPayments(dto: PaginationDto) {
    return paginate(this.prisma.payment, dto, {
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getPayment(id: number) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: id, deletedAt: null },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID  not found`);
    }

    return payment;
  }

  async getTotalAmount() {
    const result = await this.prisma.payment.aggregate({
      where: { deletedAt: null, status: PaymentStatus.APPROVED },
      _sum: {
        amount: true,
      },
    });

    const total = result._sum.amount ? Number(result._sum.amount) : 0;

    return total;
  }

  async getMeterByIdTotalAmount(id: number) {
    const result = await this.prisma.payment.aggregate({
      where: {
        deletedAt: null,
        status: PaymentStatus.APPROVED,
        OR: [
          { bill: { meterId: id, deletedAt: null } },
          { meterAccount: { meterId: id, deletedAt: null } },
        ],
      },

      _sum: {
        amount: true,
      },
    });

    if (result._sum.amount === undefined || result._sum.amount === null) {
      throw new NotFoundException(`No payments found for meter ${id}`);
    }

    if (!result) {
      throw new NotFoundException(`No payments found for meter ${id}`);
    }

    const total = result._sum.amount ? Number(result._sum.amount) : 0;

    return total;
  }

  async approvePayment(id: number) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: id, deletedAt: null },
      include: {
        bill: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID  not found`);
    }

    // Prepaid recharges have no bill; only receipt-proof payments are approved here.
    if (!payment.bill) {
      throw new BadRequestException('This payment is not linked to a bill');
    }

    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException('Only pending payments can be approved');
    }
    if (
      payment.bill.status === BillStatus.PAID ||
      payment.bill.status === BillStatus.CANCELLED
    ) {
      throw new BadRequestException('This bill is already settled');
    }

    const isFullPayment = Number(payment.amount) >= Number(payment.bill.amount);
    const targetBillStatus = isFullPayment
      ? BillStatus.PAID
      : BillStatus.PARTIAL;

    const [updatePayment] = await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id, status: PaymentStatus.PENDING, deletedAt: null },
        data: {
          status: PaymentStatus.APPROVED,
          paidAt: new Date(),
        },
      }),

      this.prisma.bill.update({
        where: {
          id: payment.bill.id,
          deletedAt: null,
          status: { notIn: [BillStatus.PAID, BillStatus.CANCELLED] },
        },
        data: {
          status: targetBillStatus,
        },
      }),
    ]);

    await this.clearPaymentCaches(payment.bill.id, payment.bill.meterId);

    await this.notificationService.createNotification({
      meterId: payment.bill.meterId,
      title: 'ငွေပေးချေမှု အတည်ပြုပြီးပါပြီ',
      message: `သင့်ရဲ့ ဘေလ်နံပါတ် ${payment.billId} အတွက် ငွေပေးချေမှု (Receipt No: ${payment.receiptNumber}) ကို အတည်ပြုပြီးဖြစ်ပါသည်။`,
    });

    return updatePayment;
  }

  async rejectPayment(id: number) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, deletedAt: null },
      include: { bill: true },
    });
    if (!payment) throw new NotFoundException(`Payment with ID ${id} not found`);
    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException('Only pending payments can be rejected');
    }
    const rejected = await this.prisma.payment.update({
      where: { id, status: PaymentStatus.PENDING, deletedAt: null },
      data: { status: PaymentStatus.REJECTED },
    });
    if (payment.bill) await this.clearPaymentCaches(payment.bill.id, payment.bill.meterId);
    return rejected;
  }

  async removePayment(id: number) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, deletedAt: null },
    });
    if (!payment) throw new NotFoundException(`Payment with ID ${id} not found`);
    if (payment.status === PaymentStatus.APPROVED) {
      throw new BadRequestException('Approved payments cannot be deleted');
    }
    const removed = await this.prisma.payment.update({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() },
      select: { id: true, deletedAt: true },
    });
    if (payment.billId) {
      const bill = await this.prisma.bill.findUnique({ where: { id: payment.billId }, select: { meterId: true } });
      if (bill) await this.clearPaymentCaches(payment.billId, bill.meterId);
    }
    return { id: removed.id, deleted: true };
  }

  /**
   * Cash collected at the counter, confirmed by the cashier. Postpaid meters
   * settle one bill in full; prepaid meters recharge their account. The
   * idempotency key makes a retried confirmation return the first payment.
   */
  async confirmCounterPayment(
    dto: ConfirmCounterPaymentDto,
  ): Promise<CounterPaymentResponseDto> {
    const existing = await this.findCounterPayment(dto);
    if (existing) return existing;

    const meter = await this.prisma.meter.findFirst({
      where: { id: dto.meterId, deletedAt: null, status: MeterStatus.ACTIVE },
    });

    if (!meter) {
      throw new NotFoundException('Meter not found');
    }

    return meter.billingType === BillingType.PREPAID
      ? this.rechargePrepaid(dto)
      : this.payPostpaidBill(dto);
  }

  private async payPostpaidBill(
    dto: ConfirmCounterPaymentDto,
  ): Promise<CounterPaymentResponseDto> {
    if (!dto.billId) {
      throw new BadRequestException(
        'A bill is required for a postpaid payment',
      );
    }

    const lockKey = RedisKeys.paymentLock(dto.billId);
    let lockToken: string | null;

    try {
      lockToken = await this.redis.acquireLock(
        lockKey,
        PAYMENT_LOCK_TTL_SECONDS,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Payment service is temporarily unavailable',
      );
    }

    if (!lockToken) {
      throw new ConflictException(
        'This bill already has a payment in progress',
      );
    }

    try {
      const existing = await this.findCounterPayment(dto);
      if (existing) return existing;

      const billId = dto.billId;
      const receiptNumber = `RCPT-${uuidv4()}`;
      const { payment, bill } = await this.prisma.$transaction(async (tx) => {
        const bill = await this.lockPayableBill(tx, billId, dto.meterId);
        if (dto.amount != null && !bill.amount.equals(dto.amount)) {
          throw new BadRequestException(
            'Only the full bill amount can be paid at the counter',
          );
        }

        const payment = await tx.payment.create({
          data: {
            billId: bill.id,
            amount: bill.amount,
            paymentMethod: PaymentMethod.CASH,
            receiptNumber,
            status: PaymentStatus.APPROVED,
            paidAt: new Date(),
            idempotencyKey: dto.idempotencyKey,
          },
        });
        await tx.bill.update({
          where: { id: bill.id },
          data: { status: BillStatus.PAID },
        });
        return { payment, bill };
      });

      await this.clearPaymentCaches(bill.id, bill.meterId);

      await this.notificationService.createNotification({
        meterId: bill.meterId,
        title: 'ငွေပေးချေမှု အတည်ပြုပြီးပါပြီ',
        message: `သင့်ရဲ့ ဘေလ်နံပါတ် ${bill.id} အတွက် ကောင်တာတွင် ငွေပေးချေမှု (Receipt No: ${receiptNumber}) ပြီးမြောက်ပါသည်။`,
      });

      return this.toCounterResponse(payment, null);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.findCounterPayment(dto);
        if (existing) return existing;
      }

      throw error;
    } finally {
      await this.redis.releaseLock(lockKey, lockToken);
    }
  }

  private async rechargePrepaid(
    dto: ConfirmCounterPaymentDto,
  ): Promise<CounterPaymentResponseDto> {
    if (dto.billId != null) {
      throw new BadRequestException('A prepaid recharge cannot target a bill');
    }
    if (dto.amount == null) {
      throw new BadRequestException(
        'An amount is required for a prepaid recharge',
      );
    }

    const amount = new Prisma.Decimal(dto.amount);
    const account = await this.meterAccountService.openAccount(dto.meterId);

    const lockKey = RedisKeys.accountLock(account.id);
    let lockToken: string | null;

    try {
      lockToken = await this.redis.acquireLock(
        lockKey,
        PAYMENT_LOCK_TTL_SECONDS,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Payment service is temporarily unavailable',
      );
    }

    if (!lockToken) {
      throw new ConflictException(
        'A recharge for this account is already in progress',
      );
    }

    try {
      const receiptNumber = `RCPT-${uuidv4()}`;

      // Payment and credit commit together; a retry must never credit twice.
      const { payment, ledger } = await this.prisma.$transaction(async (tx) => {
        const payment = await tx.payment.create({
          data: {
            meterAccountId: account.id,
            amount,
            paymentMethod: PaymentMethod.CASH,
            receiptNumber,
            status: PaymentStatus.APPROVED,
            paidAt: new Date(),
            idempotencyKey: dto.idempotencyKey,
          },
        });

        const ledger = await this.meterAccountService.credit(tx, {
          accountId: account.id,
          amount,
          idempotencyKey: `recharge:${dto.idempotencyKey}`,
          paymentId: payment.id,
          note: 'Counter recharge',
        });

        return { payment, ledger };
      });

      return this.toCounterResponse(payment, ledger.balanceAfter.toFixed(2));
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.findCounterPayment(dto);
        if (existing) return existing;
      }

      throw error;
    } finally {
      await this.redis.releaseLock(lockKey, lockToken);
    }
  }

  private async lockPayableBill(
    tx: Prisma.TransactionClient,
    billId: number,
    meterId?: number,
  ) {
    // The database row lock still holds if a request outlives its Redis lease.
    await tx.$queryRaw`SELECT id FROM "Bill" WHERE id = ${billId} FOR UPDATE`;
    return this.getPayableBill(tx, billId, meterId);
  }

  private async getPayableBill(
    db: Pick<Prisma.TransactionClient, 'bill'>,
    billId: number,
    meterId?: number,
  ) {
    const bill = await db.bill.findFirst({
      where: {
        id: billId,
        meterId,
        deletedAt: null,
        meter: { deletedAt: null },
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
    return bill;
  }

  private async findCounterPayment(dto: ConfirmCounterPaymentDto) {
    const payment = await this.prisma.payment.findUnique({
      where: { idempotencyKey: dto.idempotencyKey },
      include: {
        bill: { select: { meterId: true } },
        meterAccount: { select: { meterId: true } },
      },
    });
    if (!payment) return null;

    const meterId = payment.bill?.meterId ?? payment.meterAccount?.meterId;
    if (
      meterId !== dto.meterId ||
      payment.billId !== (dto.billId ?? null) ||
      (dto.amount == null
        ? payment.billId === null
        : !payment.amount.equals(dto.amount))
    ) {
      throw new ConflictException(
        'Idempotency key already used for a different payment',
      );
    }

    const ledger = payment.meterAccountId
      ? await this.prisma.accountLedger.findUnique({
          where: { paymentId: payment.id },
        })
      : null;
    return this.toCounterResponse(
      payment,
      ledger?.balanceAfter.toFixed(2) ?? null,
    );
  }

  private toCounterResponse(
    payment: Payment,
    balance: string | null,
  ): CounterPaymentResponseDto {
    return {
      id: payment.id,
      receiptNumber: payment.receiptNumber,
      amount: payment.amount.toFixed(2),
      paymentMethod: payment.paymentMethod,
      status: payment.status,
      paidAt: payment.paidAt,
      billId: payment.billId,
      meterAccountId: payment.meterAccountId,
      balance,
    };
  }

  private async clearPaymentCaches(billId: number, meterId: number) {
    // The bill list embeds payments; the bill and meter carry the status.
    await Promise.all([
      this.redis.deleteByPrefix(RedisKeys.bills.listPrefix),
      this.redis.delete(
        RedisKeys.bills.byId(billId),
        RedisKeys.meters.byId(meterId),
      ),
    ]);
  }
}
