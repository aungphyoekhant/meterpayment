import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import {
  MeterStatus,
  NfcCardStatus,
  NfcCardType,
  Role,
  UserStatus,
} from 'generated/prisma/enums';
import QRCode from 'qrcode';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { CreateCardDto } from './dto/create-card.dto';
import { UpdateCardStatusDto } from './dto/update-card-status.dto';
import { UpdateCardDto } from './dto/update-card.dto';
import { CardResponseDto } from './dto/card-response.dto';
import { CardQrResponseDto } from './dto/card-qr-response.dto';
import { CardHolderResponseDto } from './dto/card-holder-response.dto';

export type CardWithUser = Prisma.NfcCardGetPayload<{
  include: {
    user: {
      select: {
        id: true;
        name: true;
        status: true;
        role: true;
        deletedAt: true;
      };
    };
  };
}>;

const userSelect = {
  select: { id: true, name: true, status: true, role: true, deletedAt: true },
} as const;

function toResponse(card: CardWithUser): CardResponseDto {
  return {
    id: card.id,
    publicId: card.publicId,
    cardIdentifier: card.cardIdentifier,
    cardType: card.cardType,
    status: card.status,
    userId: card.userId,
    meterId: card.meterId,
    userName: card.user.name,
    issuedAt: card.issuedAt,
    blockedAt: card.blockedAt,
    expiresAt: card.expiresAt,
    lastUsedAt: card.lastUsedAt,
    createdAt: card.createdAt,
    updatedAt: card.updatedAt,
  };
}

@Injectable()
export class NfcCardService {
  constructor(private readonly prisma: PrismaService) {}

  async register(dto: CreateCardDto): Promise<CardResponseDto> {
    const user = await this.prisma.user.findFirst({
      where: { id: dto.userId, deletedAt: null },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new BadRequestException('Card holder is not active');
    }

    if (dto.cardType === NfcCardType.EMPLOYEE && user.role !== Role.EMPLOYEE) {
      throw new BadRequestException(
        'Employee cards can only be assigned to employee users',
      );
    }

    await this.validateMeterLink(dto.meterId, dto.cardType, user.role);

    const publicId = dto.publicId?.trim();
    if (publicId) {
      const publicIdOwner = await this.prisma.nfcCard.findUnique({
        where: { publicId },
        select: { id: true },
      });
      if (publicIdOwner)
        throw new ConflictException('QR identifier is already assigned');
    }

    const existing = await this.prisma.nfcCard.findUnique({
      where: { cardIdentifier: dto.cardIdentifier },
    });

    if (existing && existing.deletedAt === null) {
      throw new ConflictException('Card is already assigned');
    }

    if (existing) {
      const restored = await this.prisma.nfcCard.update({
        where: { id: existing.id },
        data: {
          cardType: dto.cardType,
          userId: dto.userId,
          meterId: dto.meterId ?? null,
          expiresAt: dto.expiresAt,
          status: NfcCardStatus.ACTIVE,
          blockedAt: null,
          deletedAt: null,
        },
        include: { user: userSelect },
      });
      return toResponse(restored);
    }

    const card = await this.prisma.nfcCard.create({
      data: {
        ...(publicId ? { publicId } : {}),
        cardIdentifier: dto.cardIdentifier,
        cardType: dto.cardType,
        userId: dto.userId,
        meterId: dto.meterId,
        expiresAt: dto.expiresAt,
      },
      include: { user: userSelect },
    });

    return toResponse(card);
  }

  async getCards(dto: PaginationDto) {
    const page = Number(dto.page) || 1;
    const limit = Number(dto.limit) || 10;
    const where = { deletedAt: null };

    const [cards, total] = await Promise.all([
      this.prisma.nfcCard.findMany({
        where,
        include: { user: userSelect },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.nfcCard.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: cards.map(toResponse),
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

  async getCardHolders(): Promise<CardHolderResponseDto[]> {
    return this.prisma.user.findMany({
      where: { deletedAt: null, status: UserStatus.ACTIVE },
      select: { id: true, name: true, role: true },
      orderBy: { name: 'asc' },
    });
  }

  async getCard(id: number): Promise<CardResponseDto> {
    const card = await this.prisma.nfcCard.findFirst({
      where: { id, deletedAt: null },
      include: { user: userSelect },
    });

    if (!card) {
      throw new NotFoundException(`Card with ID ${id} not found`);
    }

    return toResponse(card);
  }

  async getEmployeeCard(userId: number): Promise<CardResponseDto | null> {
    const card = await this.prisma.nfcCard.findFirst({
      where: { userId, cardType: NfcCardType.EMPLOYEE, deletedAt: null },
      include: { user: userSelect },
      orderBy: { createdAt: 'desc' },
    });
    return card ? toResponse(card) : null;
  }

  async getQrCode(id: number): Promise<CardQrResponseDto> {
    const card = await this.prisma.nfcCard.findFirst({
      where: { id, deletedAt: null },
    });
    if (!card) throw new NotFoundException(`Card with ID ${id} not found`);
    return {
      publicId: card.publicId,
      dataUrl: await QRCode.toDataURL(card.publicId, {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: 512,
      }),
    };
  }

  async getEmployeeCardQr(userId: number): Promise<CardQrResponseDto | null> {
    const card = await this.prisma.nfcCard.findFirst({
      where: { userId, cardType: NfcCardType.EMPLOYEE, deletedAt: null },
    });
    if (!card) return null;
    return {
      publicId: card.publicId,
      dataUrl: await QRCode.toDataURL(card.publicId, {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: 512,
      }),
    };
  }

  async updateStatus(
    id: number,
    dto: UpdateCardStatusDto,
  ): Promise<CardResponseDto> {
    const card = await this.prisma.nfcCard.findFirst({
      where: { id, deletedAt: null },
    });

    if (!card) {
      throw new NotFoundException(`Card with ID ${id} not found`);
    }

    const data: Prisma.NfcCardUpdateInput = { status: dto.status };
    if (
      dto.status === NfcCardStatus.BLOCKED ||
      dto.status === NfcCardStatus.LOST
    ) {
      data.blockedAt = new Date();
    } else if (dto.status === NfcCardStatus.ACTIVE) {
      data.blockedAt = null;
    }

    const updated = await this.prisma.nfcCard.update({
      where: { id },
      data,
      include: { user: userSelect },
    });

    return toResponse(updated);
  }

  async update(id: number, dto: UpdateCardDto): Promise<CardResponseDto> {
    const card = await this.prisma.nfcCard.findFirst({
      where: { id, deletedAt: null },
    });
    if (!card) throw new NotFoundException(`Card with ID ${id} not found`);

    const userId = dto.userId ?? card.userId;
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.status !== UserStatus.ACTIVE)
      throw new BadRequestException('Card holder is not active');
    const cardType = dto.cardType ?? card.cardType;
    if (cardType === NfcCardType.EMPLOYEE && user.role !== Role.EMPLOYEE) {
      throw new BadRequestException(
        'Employee cards can only be assigned to employee users',
      );
    }
    const meterId = dto.meterId === undefined ? card.meterId : dto.meterId;
    await this.validateMeterLink(meterId, cardType, user.role);
    if (card.meterId != null && userId !== card.userId) {
      throw new BadRequestException('Unlink the meter before changing the card holder');
    }

    if (dto.cardIdentifier && dto.cardIdentifier !== card.cardIdentifier) {
      const duplicate = await this.prisma.nfcCard.findFirst({
        where: {
          cardIdentifier: dto.cardIdentifier,
          id: { not: id },
          deletedAt: null,
        },
      });
      if (duplicate) throw new ConflictException('Card is already assigned');
    }

    const data: Prisma.NfcCardUpdateInput = {
      user: { connect: { id: userId } },
    };
    if (dto.cardIdentifier !== undefined)
      data.cardIdentifier = dto.cardIdentifier;
    if (dto.cardType !== undefined) data.cardType = dto.cardType;
    if (dto.meterId !== undefined) {
      data.meter = dto.meterId === null
        ? { disconnect: true }
        : { connect: { id: dto.meterId } };
    }
    if (dto.expiresAt !== undefined) data.expiresAt = dto.expiresAt;

    const updated = await this.prisma.nfcCard.update({
      where: { id },
      data,
      include: { user: userSelect },
    });
    return toResponse(updated);
  }

  private async validateMeterLink(
    meterId: number | null | undefined,
    cardType: NfcCardType,
    role: Role,
  ) {
    if (meterId == null) return;
    if (cardType !== NfcCardType.CUSTOMER || role !== Role.MEMBER) {
      throw new BadRequestException('Only a customer card assigned to a member can be linked to a meter');
    }
    const meter = await this.prisma.meter.findFirst({
      where: { id: meterId, deletedAt: null, status: MeterStatus.ACTIVE },
      select: { id: true },
    });
    if (!meter) throw new NotFoundException('Active meter not found');
  }

  async remove(id: number): Promise<{ id: number; deleted: true }> {
    const card = await this.prisma.nfcCard.findFirst({
      where: { id, deletedAt: null },
    });
    if (!card) throw new NotFoundException(`Card with ID ${id} not found`);
    await this.prisma.nfcCard.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { id, deleted: true };
  }

  /** Resolves a card to its active holder, rejecting anything unusable. */
  async resolveActiveCard(
    cardIdentifier: string,
    expectedType: NfcCardType,
  ): Promise<CardWithUser> {
    return this.resolveUsableCard(cardIdentifier, expectedType);
  }

  /** Card-wallet payments accept either customer or employee cards. */
  async resolveActivePaymentCard(
    cardIdentifier: string,
  ): Promise<CardWithUser> {
    return this.resolveUsableCard(cardIdentifier);
  }

  private async resolveUsableCard(
    cardIdentifier: string,
    expectedType?: NfcCardType,
  ): Promise<CardWithUser> {
    const card = await this.prisma.nfcCard.findUnique({
      where: { cardIdentifier },
      include: { user: userSelect },
    });

    if (!card || card.deletedAt !== null) {
      throw new NotFoundException('Card not recognized');
    }

    if (expectedType && card.cardType !== expectedType) {
      throw new BadRequestException(
        `Card is not a ${expectedType === NfcCardType.CUSTOMER ? 'customer' : 'employee'} card`,
      );
    }

    if (card.status !== NfcCardStatus.ACTIVE) {
      throw new BadRequestException(`Card is ${card.status.toLowerCase()}`);
    }

    if (card.expiresAt && card.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Card has expired');
    }

    if (
      card.user.deletedAt !== null ||
      card.user.status !== UserStatus.ACTIVE
    ) {
      throw new BadRequestException('Card holder is not active');
    }

    return card;
  }

  async resolveActiveCardByPublicId(
    publicId: string,
    expectedType: NfcCardType,
  ): Promise<CardWithUser> {
    const card = await this.prisma.nfcCard.findUnique({
      where: { publicId },
      include: { user: userSelect },
    });

    if (!card || card.deletedAt !== null) {
      throw new NotFoundException('QR card not recognized');
    }
    if (card.cardType !== expectedType) {
      throw new BadRequestException(
        `QR card is not a ${expectedType === NfcCardType.EMPLOYEE ? 'employee' : 'customer'} card`,
      );
    }
    if (card.status !== NfcCardStatus.ACTIVE) {
      throw new BadRequestException(`QR card is ${card.status.toLowerCase()}`);
    }
    if (card.expiresAt && card.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('QR card has expired');
    }
    if (
      card.user.deletedAt !== null ||
      card.user.status !== UserStatus.ACTIVE
    ) {
      throw new BadRequestException('QR card holder is not active');
    }
    return card;
  }
}
