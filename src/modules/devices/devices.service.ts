import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { generateKeyPairSync } from 'node:crypto';
import { NfcDevice, Prisma } from 'generated/prisma/client';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { DeviceAuthService } from './device-auth.service';
import { CreateDeviceDto } from './dto/create-device.dto';
import { UpdateDeviceStatusDto } from './dto/update-device-status.dto';
import { DeviceHeartbeatDto } from './dto/device-heartbeat.dto';
import {
  DeviceRegistrationResponseDto,
  DeviceResponseDto,
  HeartbeatResponseDto,
  RotateCredentialResponseDto,
} from './dto/device-response.dto';

function generateDeviceKeyPair() {
  return generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

function toResponse(device: NfcDevice): DeviceResponseDto {
  return {
    id: device.id,
    deviceCode: device.deviceCode,
    name: device.name,
    deviceType: device.deviceType,
    location: device.location,
    status: device.status,
    lastSeenAt: device.lastSeenAt,
    createdAt: device.createdAt,
    updatedAt: device.updatedAt,
  };
}

@Injectable()
export class DevicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly deviceAuth: DeviceAuthService,
  ) {}

  async register(dto: CreateDeviceDto): Promise<DeviceRegistrationResponseDto> {
    const { publicKey, privateKey } = generateDeviceKeyPair();

    try {
      const device = await this.prisma.nfcDevice.create({
        data: {
          deviceCode: dto.deviceCode,
          name: dto.name,
          deviceType: dto.deviceType,
          location: dto.location,
          publicKey,
        },
      });

      return { ...toResponse(device), privateKey };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Device code is already registered');
      }
      throw error;
    }
  }

  async getDevices(dto: PaginationDto) {
    const page = Number(dto.page) || 1;
    const limit = Number(dto.limit) || 10;
    const where = { deletedAt: null };

    const [devices, total] = await Promise.all([
      this.prisma.nfcDevice.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.nfcDevice.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: devices.map(toResponse),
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

  async getDevice(id: number): Promise<DeviceResponseDto> {
    const device = await this.prisma.nfcDevice.findFirst({
      where: { id, deletedAt: null },
    });

    if (!device) {
      throw new NotFoundException(`Device with ID ${id} not found`);
    }

    return toResponse(device);
  }

  async updateStatus(
    id: number,
    dto: UpdateDeviceStatusDto,
  ): Promise<DeviceResponseDto> {
    const device = await this.prisma.nfcDevice.findFirst({
      where: { id, deletedAt: null },
    });

    if (!device) {
      throw new NotFoundException(`Device with ID ${id} not found`);
    }

    const updated = await this.prisma.nfcDevice.update({
      where: { id },
      data: { status: dto.status },
    });

    return toResponse(updated);
  }

  async rotateCredential(id: number): Promise<RotateCredentialResponseDto> {
    const device = await this.prisma.nfcDevice.findFirst({
      where: { id, deletedAt: null },
    });

    if (!device) {
      throw new NotFoundException(`Device with ID ${id} not found`);
    }

    const { publicKey, privateKey } = generateDeviceKeyPair();

    await this.prisma.nfcDevice.update({
      where: { id },
      data: { publicKey },
    });

    return { id: device.id, deviceCode: device.deviceCode, privateKey };
  }

  async heartbeat(dto: DeviceHeartbeatDto): Promise<HeartbeatResponseDto> {
    const device = await this.deviceAuth.verifyAssertion(dto);

    return {
      deviceCode: device.deviceCode,
      status: device.status,
      lastSeenAt: new Date(),
    };
  }
}
