import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Body,
  Delete,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { Role } from 'generated/prisma/enums';
import {
  ApiPaginatedResponse,
  ApiSingleResponse,
} from 'src/common/decorators/api-response.decorator';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ScanRequestDto } from '../nfc/dto/scan-request.dto';
import { AttendanceService } from './attendance.service';
import {
  AttendanceQueryDto,
  AttendanceReportQueryDto,
} from './dto/attendance-query.dto';
import {
  AttendanceReportResponseDto,
  AttendanceScanResponseDto,
  AttendanceSessionResponseDto,
} from './dto/attendance-response.dto';
import { QrAttendanceScanDto } from './dto/qr-attendance-scan.dto';
import { UpdateAttendanceDto } from './dto/update-attendance.dto';
import { CurrentUser } from '../auth/decorators/get-user.decorator';

@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // Device-authenticated, not JWT-authenticated: the attendance reader proves
  // identity with its Ed25519 key, verified in DeviceAuthService.
  @Post('scan')
  @Public()
  @ResponseMessage('Attendance recorded successfully')
  @ApiSingleResponse(
    'Attendance recorded successfully',
    AttendanceScanResponseDto,
    '/api/v1/attendance/scan',
  )
  async scan(@Body() dto: ScanRequestDto) {
    return this.attendanceService.scan(dto);
  }

  @Post('qr-scan')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER, Role.CASHIER)
  @ResponseMessage('QR attendance recorded successfully')
  @ApiSingleResponse(
    'QR attendance recorded successfully',
    AttendanceScanResponseDto,
    '/api/v1/attendance/qr-scan',
  )
  async qrScan(@Body() dto: QrAttendanceScanDto) {
    return this.attendanceService.scanByQr(
      dto.cardPublicId,
      dto.deviceId,
      dto.requestId,
    );
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.EMPLOYEE)
  @ResponseMessage('Your attendance sessions retrieved successfully')
  @ApiPaginatedResponse('Your attendance sessions retrieved successfully', AttendanceSessionResponseDto, '/api/v1/attendance/me')
  async mySessions(@CurrentUser('id') userId: number, @Query() dto: AttendanceQueryDto) {
    return this.attendanceService.listSessions({ ...dto, userId });
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Attendance sessions retrieved successfully')
  @ApiPaginatedResponse(
    'Attendance sessions retrieved successfully',
    AttendanceSessionResponseDto,
    '/api/v1/attendance',
  )
  async listSessions(@Query() dto: AttendanceQueryDto) {
    return this.attendanceService.listSessions(dto);
  }

  @Get('report')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Attendance report ready')
  @ApiSingleResponse(
    'Attendance report ready',
    AttendanceReportResponseDto,
    '/api/v1/attendance/report',
  )
  async report(@Query() query: AttendanceReportQueryDto) {
    return this.attendanceService.report(query);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Attendance session retrieved successfully')
  @ApiSingleResponse(
    'Attendance session retrieved successfully',
    AttendanceSessionResponseDto,
    '/api/v1/attendance/:id',
  )
  async getSession(@Param('id', ParseIntPipe) id: number) {
    return this.attendanceService.getSession(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Attendance session updated successfully')
  @ApiSingleResponse(
    'Attendance session updated successfully',
    AttendanceSessionResponseDto,
    '/api/v1/attendance/:id',
  )
  async updateSession(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAttendanceDto,
  ) {
    return this.attendanceService.updateSession(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OWNER)
  @ResponseMessage('Attendance session deleted successfully')
  @ApiSingleResponse(
    'Attendance session deleted successfully',
    { type: 'object' },
    '/api/v1/attendance/:id',
  )
  async deleteSession(@Param('id', ParseIntPipe) id: number) {
    return this.attendanceService.deleteSession(id);
  }
}
