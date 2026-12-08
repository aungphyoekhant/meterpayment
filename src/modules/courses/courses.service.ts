import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/common/prisma/prisma.service';
import {
  CourseEnrollmentStatus,
  CourseQrStatus,
  CourseStatus,
  PaymentStatus,
  Role,
  UserStatus,
  CourseAttendanceMethod,
  CourseAttendanceStatus,
} from 'generated/prisma/enums';
import QRCode from 'qrcode';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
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
import { S3Service } from '../s3/s3.service';
import { NfcPaymentService } from '../nfc/nfc-payment.service';

const courseInclude = {
  _count: {
    select: { enrollments: { where: { deletedAt: null, status: 'ACTIVE' } } },
  },
} as const;
const COURSE_TIMEZONE = process.env.COURSE_TIMEZONE ?? 'Asia/Yangon';

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly nfcPaymentService: NfcPaymentService,
  ) {}

  async list(status?: CourseStatus) {
    return this.prisma.course.findMany({
      where: { deletedAt: null, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      include: courseInclude,
    });
  }

  async get(id: number) {
    const course = await this.prisma.course.findFirst({
      where: { id, deletedAt: null },
      include: courseInclude,
    });
    if (!course) throw new NotFoundException(`Course with ID ${id} not found`);
    return course;
  }

  async create(dto: CreateCourseDto) {
    this.assertDateRange(dto.startDate, dto.endDate);
    return this.prisma.course.create({
      data: {
        title: dto.title,
        description: dto.description,
        fee: dto.fee,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
        status: dto.status ?? CourseStatus.ACTIVE,
      },
      include: courseInclude,
    });
  }

  async update(id: number, dto: UpdateCourseDto) {
    await this.get(id);
    if (dto.startDate && dto.endDate)
      this.assertDateRange(dto.startDate, dto.endDate);
    const { startDate, endDate, ...courseData } = dto;
    return this.prisma.course.update({
      where: { id },
      data: {
        ...courseData,
        ...(startDate ? { startDate: new Date(startDate) } : {}),
        ...(endDate ? { endDate: new Date(endDate) } : {}),
      },
      include: courseInclude,
    });
  }

  async remove(id: number) {
    await this.get(id);
    await this.prisma.course.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { id, deleted: true };
  }

  async createSchedule(
    courseId: number,
    dto: CreateCourseScheduleDto,
  ): Promise<CourseScheduleResponseDto> {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: { id: true, startDate: true, endDate: true },
    });
    if (!course) throw new NotFoundException('Course not found');
    if (dto.endMinute <= dto.startMinute)
      throw new BadRequestException(
        'Schedule end time must be after start time',
      );
    return this.prisma.courseSchedule.create({
      data: {
        courseId,
        dayOfWeek: dto.dayOfWeek,
        startMinute: dto.startMinute,
        endMinute: dto.endMinute,
      },
    });
  }

  async listSchedules(courseId: number) {
    await this.get(courseId);
    return this.prisma.courseSchedule.findMany({
      where: { courseId, deletedAt: null },
      orderBy: [{ dayOfWeek: 'asc' }, { startMinute: 'asc' }],
    });
  }

  async updateSchedule(scheduleId: number, dto: UpdateCourseScheduleDto) {
    const current = await this.prisma.courseSchedule.findFirst({
      where: { id: scheduleId, deletedAt: null },
    });
    if (!current) throw new NotFoundException('Course schedule not found');
    const startMinute = dto.startMinute ?? current.startMinute;
    const endMinute = dto.endMinute ?? current.endMinute;
    if (endMinute <= startMinute)
      throw new BadRequestException(
        'Schedule end time must be after start time',
      );
    return this.prisma.courseSchedule.update({
      where: { id: scheduleId },
      data: { ...dto },
    });
  }

  async removeSchedule(scheduleId: number) {
    const current = await this.prisma.courseSchedule.findFirst({
      where: { id: scheduleId, deletedAt: null },
    });
    if (!current) throw new NotFoundException('Course schedule not found');
    await this.prisma.courseSchedule.update({
      where: { id: scheduleId },
      data: { deletedAt: new Date() },
    });
    return { id: scheduleId, deleted: true };
  }

  async enroll(courseId: number, userId: number, paymentRef: string) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null, status: CourseStatus.ACTIVE },
    });
    if (!course) throw new NotFoundException('Active course not found');
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, status: 'ACTIVE' },
    });
    if (!user || user.role !== Role.EMPLOYEE)
      throw new BadRequestException('Only active employees can join courses');
    const existing = await this.prisma.courseEnrollment.findFirst({
      where: { courseId, userId, deletedAt: null },
    });
    if (existing && existing.status !== CourseEnrollmentStatus.REJECTED)
      throw new ConflictException(
        'You already have an enrollment for this course',
      );
    return existing
      ? this.prisma.courseEnrollment.update({
          where: { id: existing.id },
          data: { status: CourseEnrollmentStatus.PENDING_PAYMENT, paymentRef },
          include: { course: true },
        })
      : this.prisma.courseEnrollment.create({
          data: { courseId, userId, paymentRef },
          include: { course: true },
        });
  }

  async assign(courseId: number, userId: number, paymentRef: string) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null, status: CourseStatus.ACTIVE },
    });
    if (!course) throw new NotFoundException('Active course not found');
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, status: 'ACTIVE' },
    });
    if (!user || user.role !== Role.EMPLOYEE)
      throw new BadRequestException(
        'Only active employees can be assigned to courses',
      );
    const existing = await this.prisma.courseEnrollment.findFirst({
      where: { courseId, userId, deletedAt: null },
    });
    if (existing)
      return this.prisma.courseEnrollment.update({
        where: { id: existing.id },
        data: {
          status: CourseEnrollmentStatus.ACTIVE,
          paymentRef,
          enrolledAt: new Date(),
        },
        include: { course: true },
      });
    return this.prisma.courseEnrollment.create({
      data: {
        courseId,
        userId,
        paymentRef,
        status: CourseEnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
      },
      include: { course: true },
    });
  }

  async myEnrollments(userId: number) {
    return this.prisma.courseEnrollment.findMany({
      where: { userId, deletedAt: null },
      include: { course: true },
      orderBy: { createdAt: 'desc' },
    });
  }
  async listEnrollments() {
    return this.prisma.courseEnrollment.findMany({
      where: { deletedAt: null },
      include: {
        course: true,
        payments: { orderBy: { createdAt: 'desc' }, take: 1 },
        user: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
  async approveEnrollment(id: number) {
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: { id, deletedAt: null },
      include: {
        payments: {
          where: { status: PaymentStatus.PENDING },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (enrollment.status !== CourseEnrollmentStatus.PENDING_PAYMENT)
      throw new BadRequestException('Only pending enrollments can be approved');
    if (!enrollment.payments[0])
      throw new BadRequestException(
        'A course payment receipt must be submitted before approval',
      );
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      await tx.coursePayment.update({
        where: { id: enrollment.payments[0].id },
        data: { status: PaymentStatus.APPROVED, paidAt: now },
      });
      return tx.courseEnrollment.update({
        where: { id },
        data: { status: CourseEnrollmentStatus.ACTIVE, enrolledAt: now },
        include: { course: true },
      });
    });
  }
  async rejectEnrollment(id: number) {
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: { id, deletedAt: null },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    return this.prisma.courseEnrollment.update({
      where: { id },
      data: { status: CourseEnrollmentStatus.REJECTED },
      include: { course: true },
    });
  }

  async createAttendanceQr(courseId: number): Promise<CourseQrResponseDto> {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null },
    });
    if (!course) throw new NotFoundException('Course not found');
    const qr = await this.prisma.courseQrCode.create({
      data: { courseId, expiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000) },
    });
    const payload = JSON.stringify({
      type: 'course-attendance',
      qrId: qr.publicId,
      courseId,
    });
    return {
      publicId: qr.publicId,
      courseId,
      scheduleId: null,
      expiresAt: qr.expiresAt,
      payload,
      dataUrl: await QRCode.toDataURL(payload, { margin: 2, width: 320 }),
    };
  }

  async createScheduleAttendanceQr(
    scheduleId: number,
  ): Promise<CourseQrResponseDto> {
    const schedule = await this.prisma.courseSchedule.findFirst({
      where: { id: scheduleId, deletedAt: null },
      select: { id: true, courseId: true },
    });
    if (!schedule) throw new NotFoundException('Course schedule not found');
    const qr = await this.prisma.courseQrCode.create({
      data: {
        courseId: schedule.courseId,
        scheduleId,
        expiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
      },
    });
    const payload = JSON.stringify({
      type: 'course-attendance',
      qrId: qr.publicId,
      courseId: schedule.courseId,
      scheduleId,
      expiresAt: qr.expiresAt,
    });
    return {
      publicId: qr.publicId,
      courseId: schedule.courseId,
      scheduleId,
      expiresAt: qr.expiresAt,
      payload,
      dataUrl: await QRCode.toDataURL(payload, { margin: 2, width: 320 }),
    };
  }

  async scanAttendance(
    userId: number,
    dto: CourseAttendanceScanDto,
  ): Promise<CourseAttendanceResponseDto> {
    let payload: {
      type?: string;
      qrId?: string;
      courseId?: number;
      scheduleId?: number;
    };
    try {
      payload = JSON.parse(dto.qrData) as typeof payload;
    } catch {
      throw new BadRequestException('Invalid course QR code');
    }
    if (
      payload.type !== 'course-attendance' ||
      typeof payload.qrId !== 'string' ||
      typeof payload.courseId !== 'number'
    )
      throw new BadRequestException('Invalid course QR code');
    const employee = await this.prisma.user.findFirst({
      where: {
        id: userId,
        role: Role.EMPLOYEE,
        status: UserStatus.ACTIVE,
        deletedAt: null,
      },
      select: { id: true, name: true },
    });
    if (!employee)
      throw new BadRequestException(
        'Only active employees can record course attendance',
      );
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: {
        courseId: payload.courseId,
        userId,
        status: CourseEnrollmentStatus.ACTIVE,
        deletedAt: null,
      },
    });
    if (!enrollment)
      throw new BadRequestException(
        'Owner approval is required before attending this course',
      );
    const qr = await this.prisma.courseQrCode.findFirst({
      where: {
        publicId: payload.qrId,
        courseId: payload.courseId,
        status: CourseQrStatus.ACTIVE,
        deletedAt: null,
      },
    });
    if (!qr)
      throw new NotFoundException('Course QR code is inactive or invalid');
    if (qr.expiresAt && qr.expiresAt < new Date())
      throw new BadRequestException('Attendance QR code has expired');
    const courseDates = await this.prisma.course.findFirst({
      where: { id: payload.courseId, deletedAt: null },
      select: { startDate: true, endDate: true },
    });
    const now = new Date();
    let windowStart = courseDates?.startDate;
    let windowEnd = courseDates
      ? new Date(courseDates.endDate.getTime() + 86_399_999)
      : undefined;
    if (payload.scheduleId !== undefined) {
      if (qr.scheduleId !== payload.scheduleId)
        throw new BadRequestException('QR code does not match this schedule');
      const schedule = await this.prisma.courseSchedule.findFirst({
        where: {
          id: payload.scheduleId,
          courseId: payload.courseId,
          deletedAt: null,
        },
        select: {
          dayOfWeek: true,
          startMinute: true,
          endMinute: true,
          timezone: true,
          graceMinutes: true,
          active: true,
        },
      });
      if (!schedule) throw new NotFoundException('Course schedule not found');
      if (!schedule.active)
        throw new BadRequestException('Course schedule is inactive');
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: schedule.timezone,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(now);
      const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const currentDay = weekday.indexOf(
        parts.find((part) => part.type === 'weekday')?.value ?? '',
      );
      const currentMinute =
        Number(parts.find((part) => part.type === 'hour')?.value ?? 0) * 60 +
        Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
      if (
        currentDay !== schedule.dayOfWeek ||
        currentMinute < schedule.startMinute ||
        currentMinute >= schedule.endMinute
      )
        throw new BadRequestException(
          'Attendance is outside the scheduled teaching time',
        );
      const attendanceStatus =
        currentMinute >= schedule.startMinute + schedule.graceMinutes
          ? CourseAttendanceStatus.LATE
          : CourseAttendanceStatus.PRESENT;
      windowStart = now;
      windowEnd = now;
      try {
        const attendance = await this.prisma.courseAttendance.create({
          data: {
            courseId: payload.courseId,
            scheduleId: payload.scheduleId,
            attendanceDate: new Date(
              Date.UTC(
                now.getUTCFullYear(),
                now.getUTCMonth(),
                now.getUTCDate(),
              ),
            ),
            userId,
            qrCodeId: qr.id,
            status: attendanceStatus,
            method: CourseAttendanceMethod.QR,
          },
          include: { user: { select: { name: true } } },
        });
        return {
          id: attendance.id,
          courseId: attendance.courseId,
          scheduleId: attendance.scheduleId,
          userId: attendance.userId,
          employeeName: attendance.user.name,
          attendedAt: attendance.attendedAt,
          status: attendance.status,
          method: attendance.method,
        };
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'P2002')
          throw new ConflictException(
            'Attendance is already recorded for this schedule today',
          );
        throw error;
      }
    }
    if (!windowStart || !windowEnd || now < windowStart || now > windowEnd)
      throw new BadRequestException(
        payload.scheduleId === undefined
          ? 'Course attendance is outside the course date range'
          : 'Class attendance is outside the class time window',
      );
    try {
      const attendance = await this.prisma.courseAttendance.create({
        data: {
          courseId: payload.courseId,
          scheduleId: payload.scheduleId ?? null,
          attendanceDate:
            payload.scheduleId === undefined
              ? null
              : new Date(
                  Date.UTC(
                    now.getUTCFullYear(),
                    now.getUTCMonth(),
                    now.getUTCDate(),
                  ),
                ),
          userId,
          qrCodeId: qr.id,
          status: CourseAttendanceStatus.PRESENT,
          method: CourseAttendanceMethod.QR,
        },
        include: { user: { select: { name: true } } },
      });
      return {
        id: attendance.id,
        courseId: attendance.courseId,
        userId: attendance.userId,
        scheduleId: attendance.scheduleId,
        employeeName: attendance.user.name,
        attendedAt: attendance.attendedAt,
        status: attendance.status,
        method: attendance.method,
      };
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'P2002')
        throw new ConflictException(
          'Attendance is already recorded for this course',
        );
      throw error;
    }
  }

  async listAttendance(courseId: number) {
    await this.get(courseId);
    return this.prisma.courseAttendance.findMany({
      where: { courseId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        qrCode: { select: { publicId: true } },
      },
      orderBy: { attendedAt: 'desc' },
    });
  }

  async listScheduleAttendance(scheduleId: number) {
    const schedule = await this.prisma.courseSchedule.findFirst({
      where: { id: scheduleId, deletedAt: null },
    });
    if (!schedule) throw new NotFoundException('Course schedule not found');
    return this.prisma.courseAttendance.findMany({
      where: { scheduleId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        qrCode: { select: { publicId: true } },
      },
      orderBy: { attendedAt: 'asc' },
    });
  }

  async createPayment(
    courseId: number,
    userId: number,
    dto: CreateCoursePaymentDto,
    file: Express.Multer.File,
  ) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null, status: CourseStatus.ACTIVE },
    });
    if (!course) throw new NotFoundException('Active course not found');
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: { courseId, userId, deletedAt: null },
    });
    if (!enrollment)
      throw new BadRequestException(
        'Join the course before submitting payment',
      );
    if (enrollment.status === CourseEnrollmentStatus.ACTIVE)
      throw new ConflictException('Course enrollment is already approved');

    // NFC pays from the card wallet immediately: one transaction debits the
    // wallet, writes the ledger entry, creates the payment, and activates the
    // enrollment. The owner approval step does not apply to this method.
    if (dto.paymentMethod === 'NFC') {
      return this.nfcPaymentService.payCourseWithWallet(userId, enrollment.id);
    }

    if (!file)
      throw new BadRequestException('Payment receipt image is required');
    if (!dto.receiptNumber?.trim())
      throw new BadRequestException('Payment reference is required');
    const imageKey = await this.s3.uploadFile(file, 'course-payments');
    const existingPayment = await this.prisma.coursePayment.findFirst({
      where: { enrollmentId: enrollment.id, status: PaymentStatus.PENDING },
    });
    if (existingPayment)
      throw new ConflictException(
        'A course payment is already awaiting approval',
      );
    return this.prisma.coursePayment.create({
      data: {
        enrollmentId: enrollment.id,
        amount: course.fee,
        paymentMethod: dto.paymentMethod,
        receiptNumber: dto.receiptNumber,
        transactionImage: imageKey,
      },
      include: { enrollment: { include: { course: true } } },
    });
  }

  async approveCoursePayment(id: number) {
    const payment = await this.prisma.coursePayment.findFirst({
      where: { id, status: PaymentStatus.PENDING },
      include: { enrollment: true },
    });
    if (!payment)
      throw new NotFoundException('Pending course payment not found');
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      await tx.coursePayment.update({
        where: { id },
        data: { status: PaymentStatus.APPROVED, paidAt: now },
      });
      return tx.courseEnrollment.update({
        where: { id: payment.enrollmentId },
        data: { status: CourseEnrollmentStatus.ACTIVE, enrolledAt: now },
        include: { course: true },
      });
    });
  }

  private assertDateRange(startDate: string, endDate: string) {
    if (new Date(startDate).getTime() > new Date(endDate).getTime())
      throw new BadRequestException(
        'Course start date must be before or equal to the end date',
      );
  }
}
