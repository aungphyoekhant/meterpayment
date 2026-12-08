import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from 'generated/prisma/enums';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import {
  ApiPaginatedResponse,
  ApiSingleResponse,
} from 'src/common/decorators/api-response.decorator';
import { DevicesService } from './devices.service';
import { CreateDeviceDto } from './dto/create-device.dto';
import { UpdateDeviceStatusDto } from './dto/update-device-status.dto';
import { DeviceHeartbeatDto } from './dto/device-heartbeat.dto';
import {
  DeviceRegistrationResponseDto,
  DeviceResponseDto,
  HeartbeatResponseDto,
  RotateCredentialResponseDto,
} from './dto/device-response.dto';

@Controller('devices')
export class DevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Device registered successfully')
  @ApiSingleResponse(
    'Device registered successfully',
    DeviceRegistrationResponseDto,
    '/api/v1/devices',
    HttpStatus.CREATED,
  )
  async register(@Body() dto: CreateDeviceDto) {
    return this.devicesService.register(dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Devices retrieved successfully')
  @ApiPaginatedResponse(
    'Devices retrieved successfully',
    DeviceResponseDto,
    '/api/v1/devices',
  )
  async getDevices(@Query() dto: PaginationDto) {
    return this.devicesService.getDevices(dto);
  }

  // Device-authenticated, not JWT-authenticated: the reader proves identity
  // with its Ed25519 key, verified in DeviceAuthService.
  @Post('heartbeat')
  @Public()
  @ResponseMessage('Heartbeat recorded successfully')
  @ApiSingleResponse(
    'Heartbeat recorded successfully',
    HeartbeatResponseDto,
    '/api/v1/devices/heartbeat',
  )
  async heartbeat(@Body() dto: DeviceHeartbeatDto) {
    return this.devicesService.heartbeat(dto);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Device retrieved successfully')
  @ApiSingleResponse(
    'Device retrieved successfully',
    DeviceResponseDto,
    '/api/v1/devices/:id',
  )
  async getDevice(@Param('id', ParseIntPipe) id: number) {
    return this.devicesService.getDevice(id);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Device status updated successfully')
  @ApiSingleResponse(
    'Device status updated successfully',
    DeviceResponseDto,
    '/api/v1/devices/:id/status',
  )
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDeviceStatusDto,
  ) {
    return this.devicesService.updateStatus(id, dto);
  }

  @Post(':id/rotate-credential')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Device credential rotated successfully')
  @ApiSingleResponse(
    'Device credential rotated successfully',
    RotateCredentialResponseDto,
    '/api/v1/devices/:id/rotate-credential',
  )
  async rotateCredential(@Param('id', ParseIntPipe) id: number) {
    return this.devicesService.rotateCredential(id);
  }
}
