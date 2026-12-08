import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/common/prisma/prisma.module';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';
import { DeviceAuthService } from './device-auth.service';

@Module({
  imports: [PrismaModule],
  controllers: [DevicesController],
  providers: [DevicesService, DeviceAuthService],
  exports: [DeviceAuthService, DevicesService],
})
export class DevicesModule {}
