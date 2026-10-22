import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { S3Service } from '../s3/s3.service';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { paginate } from 'src/common/utils/paginate.util';
import { BillStatus, PaymentStatus } from 'generated/prisma/enums';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3Service: S3Service,
    private readonly notificationService: NotificationService,
  ) {}

  async createPayment(dto: CreatePaymentDto, file: Express.Multer.File) {
    let imageKey: string | null = null;

    if (file) {
      imageKey = await this.s3Service.uploadFile(file, 'payments');
    }

    if (!imageKey) {
      throw new InternalServerErrorException('Failed to upload file to S3');
    }

    console.log('Image Key After Upload:', imageKey);

    if (imageKey) {
      const url = await this.s3Service.getPresignedUrl(imageKey);
      console.log('URL:', url);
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

    return payment;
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

    await this.notificationService.createNotification({
      meterId: payment.bill.meterId,
      title: 'ငွေပေးချေမှု အတည်ပြုပြီးပါပြီ',
      message: `သင့်ရဲ့ ဘေလ်နံပါတ် ${payment.billId} အတွက် ငွေပေးချေမှု (Receipt No: ${payment.receiptNumber}) ကို အတည်ပြုပြီးဖြစ်ပါသည်။`,
    });

    return updatePayment;
  }
}
