import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { CardLedgerEntryType, CardTopUpStatus, NfcCardStatus, NfcCardType, PaymentMethod } from 'generated/prisma/enums';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { S3Service } from '../s3/s3.service';
import { CreateCardTopUpDto, CreateMeterWalletTopUpDto } from './dto/card-wallet.dto';

export type MeterWalletSession = { cardId: number; cardUserId: number; meterId: number };

@Injectable()
export class CardWalletService {
  constructor(private readonly prisma: PrismaService, private readonly s3: S3Service) {}

  async getMyWallet(userId: number) {
    const card = await this.prisma.nfcCard.findFirst({
      where: { userId, status: NfcCardStatus.ACTIVE, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!card) throw new NotFoundException('No active NFC card is assigned to you');
    const wallet = await this.prisma.cardWallet.upsert({
      where: { cardId: card.id }, create: { userId, cardId: card.id }, update: {},
      include: { card: { select: { cardIdentifier: true, publicId: true } } },
    });
    return { id: wallet.id, balance: wallet.balance.toFixed(2), cardIdentifier: wallet.card.cardIdentifier, publicId: wallet.card.publicId, cardType: card.cardType };
  }

  async submitTopUp(userId: number, dto: CreateCardTopUpDto, file: Express.Multer.File) {
    const card = await this.prisma.nfcCard.findFirst({
      where: { userId, cardIdentifier: dto.cardIdentifier, status: NfcCardStatus.ACTIVE, deletedAt: null },
    });
    if (!card) throw new NotFoundException('Active NFC card not found');
    return this.createTopUp(userId, card.id, dto, file);
  }

  private async linkedCard(session: MeterWalletSession) {
    const card = await this.prisma.nfcCard.findFirst({
      where: {
        id: session.cardId,
        userId: session.cardUserId,
        meterId: session.meterId,
        cardType: NfcCardType.CUSTOMER,
        status: NfcCardStatus.ACTIVE,
        deletedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { id: true, cardIdentifier: true },
    });
    if (!card) throw new NotFoundException('Active linked NFC card not found');
    return card;
  }

  async getMeterWallet(session: MeterWalletSession) {
    const card = await this.linkedCard(session);
    const wallet = await this.prisma.cardWallet.findFirst({
      where: { cardId: card.id, userId: session.cardUserId },
      select: { balance: true },
    });
    return { cardIdentifier: card.cardIdentifier, balance: wallet?.balance.toFixed(2) ?? '0.00' };
  }

  async listMeterTopUps(session: MeterWalletSession) {
    const card = await this.linkedCard(session);
    return this.prisma.cardTopUpRequest.findMany({
      where: { cardId: card.id, userId: session.cardUserId },
      select: { id: true, amount: true, paymentMethod: true, receiptNumber: true, status: true, rejectionReason: true, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 50,
    });
  }

  async submitMeterTopUp(session: MeterWalletSession, dto: CreateMeterWalletTopUpDto, file: Express.Multer.File) {
    const card = await this.linkedCard(session);
    return this.createTopUp(session.cardUserId, card.id, dto, file);
  }

  private async createTopUp(userId: number, cardId: number, dto: CreateMeterWalletTopUpDto, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Top-up receipt image is required');
    if (dto.paymentMethod === PaymentMethod.NFC) throw new BadRequestException('NFC cannot be used as a top-up transfer channel');
    const duplicate = await this.prisma.cardTopUpRequest.findUnique({ where: { receiptNumber: dto.receiptNumber } });
    if (duplicate) throw new ConflictException('This receipt number was already submitted');
    const receiptImage = await this.s3.uploadFile(file, 'card-topups');
    try {
      return await this.prisma.cardTopUpRequest.create({
        data: { userId, cardId, amount: new Prisma.Decimal(dto.amount), paymentMethod: dto.paymentMethod, receiptImage, receiptNumber: dto.receiptNumber },
        include: { card: { select: { cardIdentifier: true } } },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('This receipt number was already submitted');
      throw error;
    }
  }

  async listMyTopUps(userId: number) {
    const requests = await this.prisma.cardTopUpRequest.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
    return Promise.all(requests.map((request) => this.withReceiptUrl(request)));
  }

  async listTopUps(status?: CardTopUpStatus) {
    const requests = await this.prisma.cardTopUpRequest.findMany({
      where: status ? { status } : {},
      include: { user: { select: { id: true, name: true, email: true } }, card: { select: { cardIdentifier: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return Promise.all(requests.map((request) => this.withReceiptUrl(request)));
  }

  async approveTopUp(id: number) {
    const now = new Date();
    try {
      return await this.prisma.$transaction(async (tx) => {
        const request = await tx.cardTopUpRequest.findFirst({ where: { id, status: CardTopUpStatus.PENDING } });
        if (!request) throw new NotFoundException('Pending top-up request not found');
        await tx.$queryRaw`SELECT id FROM "NfcCard" WHERE id = ${request.cardId} FOR UPDATE`;
        const card = await tx.nfcCard.findFirst({
          where: { id: request.cardId, userId: request.userId, deletedAt: null, status: NfcCardStatus.ACTIVE },
          select: { id: true },
        });
        if (!card) throw new ConflictException('The card is inactive or its holder has changed');
        const claimed = await tx.cardTopUpRequest.updateMany({
          where: { id, status: CardTopUpStatus.PENDING },
          data: { status: CardTopUpStatus.APPROVED, reviewedAt: now },
        });
        if (!claimed.count) throw new ConflictException('This request was already reviewed');
        const wallet = await tx.cardWallet.upsert({ where: { cardId: request.cardId }, create: { userId: request.userId, cardId: request.cardId }, update: {} });
        if (wallet.userId !== request.userId) throw new ConflictException('The wallet holder has changed');
        const updatedWallet = await tx.cardWallet.update({ where: { id: wallet.id }, data: { balance: { increment: request.amount } } });
        const ledger = await tx.cardWalletLedger.create({
          data: { walletId: wallet.id, topUpRequestId: request.id, entryType: CardLedgerEntryType.CREDIT, amount: request.amount, balanceAfter: updatedWallet.balance, note: `Top-up ${request.receiptNumber}` },
        });
        const topUp = { ...request, status: CardTopUpStatus.APPROVED, reviewedAt: now };
        return { topUp, balance: updatedWallet.balance.toFixed(2), ledgerId: ledger.id };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('This top-up was already approved');
      throw error;
    }
  }

  async rejectTopUp(id: number, rejectionReason?: string) {
    const result = await this.prisma.cardTopUpRequest.updateMany({ where: { id, status: CardTopUpStatus.PENDING }, data: { status: CardTopUpStatus.REJECTED, reviewedAt: new Date(), rejectionReason } });
    if (!result.count) throw new NotFoundException('Pending top-up request not found');
    return { id, status: CardTopUpStatus.REJECTED };
  }

  private async withReceiptUrl<T extends { receiptImage: string }>(request: T) {
    return { ...request, receiptImageUrl: await this.s3.getPresignedUrl(request.receiptImage) };
  }
}
