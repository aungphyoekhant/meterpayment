import {
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import {
  BillStatus,
  BillingType,
  MeterStatus,
  NfcCardType,
  NfcDeviceType,
  NfcScanPurpose,
  NfcScanResult,
} from 'generated/prisma/enums';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { DeviceAuthService } from '../devices/device-auth.service';
import { CardWithUser, NfcCardService } from './nfc-card.service';
import { ScanRequestDto } from './dto/scan-request.dto';
import {
  CustomerMeterSummaryDto,
  ScanResponseDto,
} from './dto/scan-response.dto';
import { PreviewPaymentDto } from './dto/payment-preview.dto';
import { PaymentPreviewResponse } from './dto/payment-preview-response.dto';

const OUTSTANDING_STATUSES: BillStatus[] = [
  BillStatus.UNPAID,
  BillStatus.PARTIAL,
  BillStatus.OVERDUE,
];

@Injectable()
export class NfcService {
  private readonly logger = new Logger(NfcService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly deviceAuth: DeviceAuthService,
    private readonly cardService: NfcCardService,
  ) {}

  /** Identifies a customer at the counter. Never creates a financial record. */
  async scan(dto: ScanRequestDto): Promise<ScanResponseDto> {
    const device = await this.deviceAuth.verifyAssertion(dto, [
      dto.cardIdentifier,
    ]);

    if (device.deviceType !== NfcDeviceType.PAYMENT_COUNTER) {
      throw new ForbiddenException(
        'Device is not authorized for payment scans',
      );
    }

    let card: CardWithUser;
    try {
      card = await this.cardService.resolveActiveCard(
        dto.cardIdentifier,
        NfcCardType.CUSTOMER,
      );
    } catch (error) {
      await this.logRejected(device.id, dto, error);
      throw error;
    }

    const meters = await this.buildMeterSummaries(
      card.meterId == null ? { userId: card.userId } : { id: card.meterId },
    );

    try {
      await this.prisma.$transaction([
        this.prisma.nfcScanLog.create({
          data: {
            requestId: dto.requestId,
            purpose: NfcScanPurpose.PAYMENT,
            result: NfcScanResult.SUCCESS,
            scannedAt: new Date(dto.timestamp),
            deviceId: device.id,
            cardId: card.id,
          },
        }),
        this.prisma.nfcCard.update({
          where: { id: card.id },
          data: { lastUsedAt: new Date() },
        }),
      ]);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Request already processed');
      }
      throw error;
    }

    return {
      customer: { id: card.user.id, displayName: card.user.name },
      meters,
    };
  }

  async getCustomerMeters(
    customerId: number,
  ): Promise<CustomerMeterSummaryDto[]> {
    const user = await this.prisma.user.findFirst({
      where: { id: customerId, deletedAt: null },
    });

    if (!user) {
      throw new NotFoundException('Customer not found');
    }

    return this.buildMeterSummaries({
      OR: [
        { userId: customerId },
        {
          nfcCards: {
            some: {
              userId: customerId,
              cardType: NfcCardType.CUSTOMER,
              status: 'ACTIVE',
              deletedAt: null,
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
          },
        },
      ],
    });
  }

  /** Shows what paying this meter would look like. Moves no money. */
  async previewPayment(
    dto: PreviewPaymentDto,
  ): Promise<PaymentPreviewResponse> {
    const meter = await this.prisma.meter.findFirst({
      where: { id: dto.meterId, deletedAt: null, status: MeterStatus.ACTIVE },
    });

    if (!meter) {
      throw new NotFoundException('Meter not found');
    }

    if (meter.billingType === BillingType.PREPAID) {
      const account = await this.prisma.meterAccount.findFirst({
        where: { meterId: meter.id, deletedAt: null },
      });

      const balance = account?.balance ?? new Prisma.Decimal(0);
      const rechargeAmount =
        dto.amount != null ? new Prisma.Decimal(dto.amount) : null;

      return {
        billingType: BillingType.PREPAID,
        meterId: meter.id,
        meterNumber: meter.meterNumber,
        currentBalance: balance.toFixed(2),
        rechargeAmount: rechargeAmount?.toFixed(2) ?? null,
        projectedBalance: rechargeAmount
          ? balance.add(rechargeAmount).toFixed(2)
          : null,
      };
    }

    const bills = await this.prisma.bill.findMany({
      where: {
        meterId: meter.id,
        status: { in: OUTSTANDING_STATUSES },
        deletedAt: null,
        ...(dto.billId ? { id: dto.billId } : {}),
      },
      orderBy: { dueDate: 'asc' },
    });

    if (dto.billId && bills.length === 0) {
      throw new NotFoundException(
        'No outstanding bill with that ID for this meter',
      );
    }

    return {
      billingType: BillingType.POSTPAID,
      meterId: meter.id,
      meterNumber: meter.meterNumber,
      bills: bills.map((bill) => ({
        id: bill.id,
        amount: bill.amount.toFixed(2),
        dueDate: bill.dueDate,
        status: bill.status,
      })),
    };
  }

  private async buildMeterSummaries(
    scope: Prisma.MeterWhereInput,
  ): Promise<CustomerMeterSummaryDto[]> {
    const meters = await this.prisma.meter.findMany({
      where: { ...scope, deletedAt: null, status: MeterStatus.ACTIVE },
      include: { account: true },
      orderBy: { meterNumber: 'asc' },
    });

    const meterIds = meters.map((meter) => meter.id);
    const outstanding = meterIds.length
      ? await this.prisma.bill.groupBy({
          by: ['meterId'],
          where: {
            meterId: { in: meterIds },
            status: { in: OUTSTANDING_STATUSES },
            deletedAt: null,
          },
          _sum: { amount: true },
        })
      : [];

    const outstandingByMeter = new Map(
      outstanding.map((entry) => [
        entry.meterId,
        entry._sum.amount ?? new Prisma.Decimal(0),
      ]),
    );

    return meters.map((meter) => {
      const summary: CustomerMeterSummaryDto = {
        id: meter.id,
        meterNumber: meter.meterNumber,
        billingType: meter.billingType,
      };

      if (meter.billingType === BillingType.PREPAID) {
        summary.availableBalance = (
          meter.account?.balance ?? new Prisma.Decimal(0)
        ).toFixed(2);
      } else {
        summary.outstandingAmount = (
          outstandingByMeter.get(meter.id) ?? new Prisma.Decimal(0)
        ).toFixed(2);
      }

      return summary;
    });
  }

  private async logRejected(
    deviceId: number,
    dto: ScanRequestDto,
    error: unknown,
  ): Promise<void> {
    const errorCode =
      error instanceof HttpException ? error.message : 'INTERNAL_ERROR';

    try {
      await this.prisma.nfcScanLog.create({
        data: {
          requestId: dto.requestId,
          purpose: NfcScanPurpose.PAYMENT,
          result: NfcScanResult.REJECTED,
          errorCode,
          scannedAt: new Date(dto.timestamp),
          deviceId,
        },
      });
    } catch (logError) {
      // A replayed rejection collides with its original log entry; the
      // original rejection stands, so there is nothing more to record.
      if (!(
        logError instanceof Prisma.PrismaClientKnownRequestError &&
        logError.code === 'P2002'
      )) {
        this.logger.error(
          'Failed to record rejected scan',
          logError instanceof Error ? logError.stack : String(logError),
        );
      }
    }
  }
}
