import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { createPublicKey, verify } from 'node:crypto';
import { NfcDevice } from 'generated/prisma/client';
import { NfcDeviceStatus } from 'generated/prisma/enums';
import { PrismaService } from 'src/common/prisma/prisma.service';
import { RateLimiterService } from 'src/modules/redis/rate-limiter.service';
import { DeviceAssertionDto } from './dto/device-assertion.dto';
import {
  DEVICE_ASSERTION_MAX_SKEW_MS,
  DEVICE_AUTH_RATE_LIMIT,
  DEVICE_AUTH_RATE_WINDOW_SECONDS,
} from './device-auth.constants';

@Injectable()
export class DeviceAuthService {
  private readonly logger = new Logger(DeviceAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  /**
   * Verifies a device-signed assertion and returns the active device.
   * signedFields are appended to the signing input in the given order, so each
   * endpoint documents exactly what the device must sign.
   */
  async verifyAssertion(
    assertion: DeviceAssertionDto,
    signedFields: string[] = [],
  ): Promise<NfcDevice> {
    const device = await this.prisma.nfcDevice.findFirst({
      where: { deviceCode: assertion.deviceCode, deletedAt: null },
    });

    if (!device) {
      throw new UnauthorizedException('Device authentication failed');
    }

    if (device.status !== NfcDeviceStatus.ACTIVE) {
      throw new ForbiddenException('Device is not active');
    }

    const timestamp = Date.parse(assertion.timestamp);
    if (
      Number.isNaN(timestamp) ||
      Math.abs(Date.now() - timestamp) > DEVICE_ASSERTION_MAX_SKEW_MS
    ) {
      throw new UnauthorizedException(
        'Request timestamp is outside the allowed window',
      );
    }

    const signingInput = [
      assertion.deviceCode,
      assertion.requestId,
      assertion.timestamp,
      ...signedFields,
    ].join('.');

    let signatureValid = false;
    try {
      signatureValid = verify(
        null,
        Buffer.from(signingInput),
        createPublicKey(device.publicKey),
        Buffer.from(assertion.signature, 'base64'),
      );
    } catch {
      signatureValid = false;
    }

    if (!signatureValid) {
      this.logger.warn(`Invalid device signature for ${assertion.deviceCode}`);
      throw new UnauthorizedException('Device authentication failed');
    }

    const rate = await this.rateLimiter.consume(
      'device-auth',
      assertion.deviceCode,
      DEVICE_AUTH_RATE_LIMIT,
      DEVICE_AUTH_RATE_WINDOW_SECONDS,
    );

    if (!rate.allowed) {
      throw new HttpException(
        'Too many requests for this device',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    await this.prisma.nfcDevice.update({
      where: { id: device.id },
      data: { lastSeenAt: new Date() },
    });

    return device;
  }
}
