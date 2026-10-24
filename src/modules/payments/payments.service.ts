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
import { CreatePaymentDto } from './dto/create-payment.dto';
import { S3Service } from '../s3/s3.service';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { BillStatus, PaymentStatus } from 'generated/prisma/enums';
import { NotificationService } from '../notification/notification.service';
import { PAYMENT_LOCK_TTL_SECONDS } from 'src/modules/redis/redis.constants';
import { RedisKeys } from 'src/modules/redis/redis.keys';
import { RedisService } from 'src/modules/redis/redis.service';
import { RateLimiterService } from 'src/modules/redis/rate-limiter.service';

const PAYMENT_ATTEMPTS_PER_MINUTE = 5;

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3Service: S3Service,
    private readonly notificationService: NotificationService,
    private readonly redis: RedisService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  async createPayment(dto: CreatePaymentDto, file: Express.Multer.File) {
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

    // Two requests for the same bill must not both pass the checks below.
    // A lock is the only guard that holds across processes.
    const lockKey = RedisKeys.paymentLock(dto.billId);
    let lockToken: string | null;

    try {
      lockToken = await this.redis.acquireLock(
        lockKey,
        PAYMENT_LOCK_TTL_SECONDS,
      );
    } catch {
      // No lock means no guarantee against a double charge. Refuse the write.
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
      let imageKey: string | null = null;

      if (file) {
        imageKey = await this.s3Service.uploadFile(file, 'payments');
      }

      if (!imageKey) {
        throw new InternalServerErrorException('Failed to upload file to S3');
      }

      const bill = await this.prisma.bill.findUnique({
        where: { id: dto.billId },
        include: { payments: true },
      });

      if (!bill) {
        throw new NotFoundException('Bill not found');
      }

      // One live payment per bill: the amount is always the full bill amount,
      // so a second payment would charge the member twice. A rejected payment
      // does not count, the member can pay again.
      const livePayments = bill.payments.filter(
        (payment) => payment.status !== PaymentStatus.REJECTED,
      );

      if (livePayments.length > 0) {
        throw new BadRequestException('This bill already has a payment');
      }

      const [payment] = await this.prisma.$transaction([
        this.prisma.payment.create({
          data: {
            billId: dto.billId,
            amount: bill.amount,
            paymentMethod: dto.paymentMethod,
            receiptNumber: dto.receiptNumber,
            transactionImage: imageKey,
            status: 'PENDING',
          },
        }),
      ]);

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
    const payment = await this.prisma.payment.findUnique({
      where: { id: id },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID  not found`);
    }

    return payment;
  }

  async getTotalAmount() {
    const result = await this.prisma.payment.aggregate({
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
        bill: {
          meterId: id,
        },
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
    const payment = await this.prisma.payment.findUnique({
      where: { id: id },
      include: {
        bill: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID  not found`);
    }

    if (payment.status === PaymentStatus.APPROVED) {
      throw new BadRequestException('This payment was already approved');
    }

    const isFullPayment = Number(payment.amount) >= Number(payment.bill.amount);
    const targetBillStatus = isFullPayment
      ? BillStatus.PAID
      : BillStatus.PARTIAL;

    const [updatePayment] = await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id: id },
        data: {
          status: PaymentStatus.APPROVED,
          paidAt: new Date(),
        },
      }),

      this.prisma.bill.update({
        where: { id: payment.bill.id },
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
