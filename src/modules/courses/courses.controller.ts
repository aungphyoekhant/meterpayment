import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  HttpStatus,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role, CourseStatus } from 'generated/prisma/enums';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { EnrollCourseDto } from './dto/enroll-course.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/get-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  ApiSingleResponse,
  ApiListResponse,
} from 'src/common/decorators/api-response.decorator';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import {
  CourseAttendanceResponseDto,
  CourseAttendanceScanDto,
  CourseQrResponseDto,
} from './dto/course-attendance.dto';
import { CreateCoursePaymentDto } from './dto/course-payment.dto';
import {
  CourseScheduleResponseDto,
  CreateCourseScheduleDto,
  UpdateCourseScheduleDto,
} from './dto/course-schedule.dto';

@Controller('courses')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}
  @Get() @Roles(Role.OWNER, Role.EMPLOYEE, Role.MEMBER) list(
    @Query('status') status?: CourseStatus,
  ) {
    return this.courses.list(status);
  }
  @Get('enrollments/me') @Roles(Role.EMPLOYEE) mine(
    @CurrentUser('id') id: number,
  ) {
    return this.courses.myEnrollments(id);
  }
  @Get('enrollments') @Roles(Role.OWNER) enrollments() {
    return this.courses.listEnrollments();
  }
  @Patch('enrollments/:id/approve') @Roles(Role.OWNER) approve(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.courses.approveEnrollment(id);
  }
  @Patch('enrollments/:id/reject') @Roles(Role.OWNER) reject(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.courses.rejectEnrollment(id);
  }
  @Post(':id/attendance-qr')
  @Roles(Role.OWNER)
  @ResponseMessage('Course attendance QR created')
  @ApiSingleResponse(
    'Course attendance QR created',
    CourseQrResponseDto,
    '/api/v1/courses/:id/attendance-qr',
    HttpStatus.CREATED,
  )
  createAttendanceQr(@Param('id', ParseIntPipe) id: number) {
    return this.courses.createAttendanceQr(id);
  }
  @Post(':id/schedules')
  @Roles(Role.OWNER)
  @ResponseMessage('Course schedule created')
  @ApiSingleResponse('Course schedule created', CourseScheduleResponseDto, '/api/v1/courses/:id/schedules', HttpStatus.CREATED)
  createSchedule(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateCourseScheduleDto) {
    return this.courses.createSchedule(id, dto);
  }
  @Get(':id/schedules')
  @Roles(Role.OWNER, Role.EMPLOYEE)
  @ApiListResponse('Course schedules retrieved', CourseScheduleResponseDto, '/api/v1/courses/:id/schedules')
  listSchedules(@Param('id', ParseIntPipe) id: number) {
    return this.courses.listSchedules(id);
  }
  @Patch('schedules/:scheduleId')
  @Roles(Role.OWNER)
  updateSchedule(@Param('scheduleId', ParseIntPipe) scheduleId: number, @Body() dto: UpdateCourseScheduleDto) {
    return this.courses.updateSchedule(scheduleId, dto);
  }
  @Delete('schedules/:scheduleId')
  @Roles(Role.OWNER)
  removeSchedule(@Param('scheduleId', ParseIntPipe) scheduleId: number) {
    return this.courses.removeSchedule(scheduleId);
  }
  @Post('schedules/:scheduleId/attendance-qr')
  @Roles(Role.OWNER)
  @ResponseMessage('Schedule attendance QR created')
  @ApiSingleResponse('Schedule attendance QR created', CourseQrResponseDto, '/api/v1/courses/schedules/:scheduleId/attendance-qr', HttpStatus.CREATED)
  createScheduleAttendanceQr(@Param('scheduleId', ParseIntPipe) scheduleId: number) {
    return this.courses.createScheduleAttendanceQr(scheduleId);
  }
  @Get('schedules/:scheduleId/attendance')
  @Roles(Role.OWNER)
  @ApiListResponse('Schedule attendance retrieved', CourseAttendanceResponseDto, '/api/v1/courses/schedules/:scheduleId/attendance')
  listScheduleAttendance(@Param('scheduleId', ParseIntPipe) scheduleId: number) {
    return this.courses.listScheduleAttendance(scheduleId);
  }
  @Get(':id/attendance')
  @Roles(Role.OWNER)
  @ResponseMessage('Course attendance retrieved')
  @ApiListResponse(
    'Course attendance retrieved',
    CourseAttendanceResponseDto,
    '/api/v1/courses/:id/attendance',
  )
  listAttendance(@Param('id', ParseIntPipe) id: number) {
    return this.courses.listAttendance(id);
  }
  @Post('attendance/scan')
  @Roles(Role.EMPLOYEE)
  @ResponseMessage('Course attendance recorded successfully')
  @ApiSingleResponse(
    'Course attendance recorded successfully',
    CourseAttendanceResponseDto,
    '/api/v1/courses/attendance/scan',
  )
  scanAttendance(
    @CurrentUser('id') userId: number,
    @Body() dto: CourseAttendanceScanDto,
  ) {
    return this.courses.scanAttendance(userId, dto);
  }
  @Post(':id/pay')
  @Roles(Role.EMPLOYEE)
  @UseInterceptors(FileInterceptor('transactionImage'))
  @ResponseMessage('Course payment submitted')
  pay(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
    @Body() dto: CreateCoursePaymentDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.courses.createPayment(id, userId, dto, file);
  }
  @Patch('payments/:id/approve')
  @Roles(Role.OWNER)
  @ResponseMessage('Course payment approved')
  approveCoursePayment(@Param('id', ParseIntPipe) id: number) {
    return this.courses.approveCoursePayment(id);
  }
  @Post(':id/enroll') @Roles(Role.EMPLOYEE) enroll(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EnrollCourseDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.courses.enroll(id, userId, dto.paymentRef);
  }
  @Post(':id/assign/:userId') @Roles(Role.OWNER) assign(
    @Param('id', ParseIntPipe) id: number,
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: EnrollCourseDto,
  ) {
    return this.courses.assign(id, userId, dto.paymentRef);
  }
  @Get(':id') @Roles(Role.OWNER, Role.EMPLOYEE, Role.MEMBER) get(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.courses.get(id);
  }
  @Post() @Roles(Role.OWNER) create(@Body() dto: CreateCourseDto) {
    return this.courses.create(dto);
  }
  @Patch(':id') @Roles(Role.OWNER) update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCourseDto,
  ) {
    return this.courses.update(id, dto);
  }
  @Delete(':id') @Roles(Role.OWNER) remove(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.courses.remove(id);
  }
}
