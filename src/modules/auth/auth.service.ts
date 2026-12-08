import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RegisterDto } from './dto/register-dto';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { createHash, timingSafeEqual } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { UserStatus } from 'generated/prisma/enums';
import { LoginDto } from './dto/login-dto';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { LoginResponseDto } from './dto/login-response.dto';
import { RegisterResponseDto } from './dto/register-response.dto';
import { RateLimiterService } from 'src/modules/redis/rate-limiter.service';
import { CreateManagedUserDto } from './dto/create-managed-user.dto';
import { ManagedUserResponseDto } from './dto/managed-user-response.dto';

const LOGIN_ATTEMPTS_PER_MINUTE = 5;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  async register(dto: RegisterDto): Promise<RegisterResponseDto> {
    const registrationKey = this.configService.get<string>(
      'OWNER_REGISTRATION_KEY',
    );
    const digest = (value: string) =>
      createHash('sha256').update(value).digest();
    if (
      !registrationKey ||
      !dto.registrationKey ||
      !timingSafeEqual(digest(registrationKey), digest(dto.registrationKey))
    ) {
      throw new ForbiddenException(
        'A valid owner registration key is required',
      );
    }

    const existingUser = await this.prisma.user.findFirst({
      where: {
        email: dto.email,
        deletedAt: null,
      },
    });

    if (existingUser) {
      throw new BadRequestException('User already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const newUser = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        password: hashedPassword,
      },
      // Never expose the password hash or the refresh token.
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        deletedAt: true,
      },
    });

    return {
      data: newUser,
    };
  }

  async login(dto: LoginDto): Promise<LoginResponseDto> {
    // Brute-force guard: five attempts per email per minute.
    const rate = await this.rateLimiter.consume(
      'login',
      dto.email,
      LOGIN_ATTEMPTS_PER_MINUTE,
      60,
    );

    if (!rate.allowed) {
      throw new HttpException(
        'Too many login attempts, try again shortly',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.prisma.user.findFirst({
      where: {
        email: dto.email,
        status: UserStatus.ACTIVE,
        deletedAt: null,
      },
    });

    if (!user) {
      throw new BadRequestException('Invalid email or password');
    }

    if (!user.password) {
      throw new BadRequestException();
    }

    const isPasswordCorrect = await bcrypt.compare(dto.password, user.password);

    if (!isPasswordCorrect) {
      throw new BadRequestException('Invalid email or password');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accesToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('JWT_ACCESS_SECRET'),

      expiresIn: '1d',
    });

    const refreshToken = await this.jwtService.signAsync(
      {
        sub: user.id,
      },
      {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),

        expiresIn: this.configService.get<string>(
          'JWT_REFRESH_EXPIRATION',
          '7d',
        ) as any,
      },
    );

    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: refreshToken },
    });

    return {
      data: {
        access_token: accesToken,
        refresh_token: refreshToken,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
        },
      },
    };
  }

  async createManagedUser(dto: CreateManagedUserDto): Promise<RegisterResponseDto> {
    const existingUser = await this.prisma.user.findFirst({ where: { email: dto.email, deletedAt: null } });
    if (existingUser) throw new BadRequestException('User already exists');
    const password = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { name: dto.name, email: dto.email, password, phone: dto.phone, role: dto.role, status: UserStatus.ACTIVE },
      select: { id: true, name: true, email: true, phone: true, role: true, status: true, createdAt: true, updatedAt: true, deletedAt: true },
    });
    return { data: user };
  }

  async listManagedUsers(): Promise<ManagedUserResponseDto[]> {
    return this.prisma.user.findMany({
      where: { deletedAt: null, role: { not: 'OWNER' } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, email: true, phone: true, role: true, status: true, createdAt: true, updatedAt: true },
    });
  }

  async getManagedUser(id: number): Promise<ManagedUserResponseDto> {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null, role: { not: 'OWNER' } },
      select: { id: true, name: true, email: true, phone: true, role: true, status: true, createdAt: true, updatedAt: true },
    });
    if (!user) throw new NotFoundException(`User with ID ${id} not found`);
    return user;
  }
}
