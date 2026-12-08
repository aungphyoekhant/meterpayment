import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { MeterStatus, NfcCardStatus, NfcCardType, Role, UserStatus } from 'generated/prisma/enums';
import { PrismaService } from 'src/common/prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: { sub: number; meterId?: number; cardId?: number }) {
    if (payload.meterId !== undefined) {
      const meter = await this.prisma.meter.findFirst({
        where: {
          id: payload.meterId,
          deletedAt: null,
          status: MeterStatus.ACTIVE,
          ...(payload.cardId === undefined ? {} : {
            nfcCards: {
              some: {
                id: payload.cardId,
                userId: payload.sub,
                cardType: NfcCardType.CUSTOMER,
                status: NfcCardStatus.ACTIVE,
                deletedAt: null,
                OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
                user: { deletedAt: null, role: Role.MEMBER, status: UserStatus.ACTIVE },
              },
            },
          }),
        },
        select: { id: true },
      });
      if (!meter) throw new UnauthorizedException();
      return {
        role: Role.MEMBER,
        meterId: meter.id,
        ...(payload.cardId === undefined ? {} : {
          cardId: payload.cardId,
          cardUserId: payload.sub,
        }),
      };
    }

    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null, status: UserStatus.ACTIVE },
      select: { id: true, email: true, role: true },
    });
    if (!user) throw new UnauthorizedException();
    return user;
  }
}
