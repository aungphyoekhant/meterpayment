import { ConflictException, BadRequestException } from '@nestjs/common';
jest.mock('@nestjs/config', () => ({ ConfigService: class ConfigService {} }));
jest.mock('../s3/s3.service', () => ({ S3Service: class S3Service {} }));
import { CoursesService } from './courses.service';

describe('CoursesService course attendance', () => {
  const prisma = {
    user: { findFirst: jest.fn() },
    courseEnrollment: { findFirst: jest.fn() },
    courseQrCode: { findFirst: jest.fn(), create: jest.fn() },
    courseAttendance: { create: jest.fn(), findMany: jest.fn() },
    course: { findFirst: jest.fn() },
    courseSchedule: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
  } as any;
  const nfcPayment = { payCourseWithWallet: jest.fn() } as any;
  let service: CoursesService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new CoursesService(
      prisma,
      { uploadFile: jest.fn() } as any,
      nfcPayment,
    );
  });

  const qrData = JSON.stringify({
    type: 'course-attendance',
    qrId: 'qr-1',
    courseId: 7,
  });

  it('requires owner approval before an employee can attend', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 12, name: 'Employee' });
    prisma.courseEnrollment.findFirst.mockResolvedValue(null);

    await expect(service.scanAttendance(12, { qrData })).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.courseQrCode.findFirst).not.toHaveBeenCalled();
  });

  it('records one approved employee attendance and rejects a duplicate', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 12, name: 'Employee' });
    prisma.courseEnrollment.findFirst.mockResolvedValue({ id: 3 });
    prisma.courseQrCode.findFirst.mockResolvedValue({ id: 4 });
    prisma.course.findFirst.mockResolvedValue({
      startDate: new Date('2026-01-01'),
      endDate: new Date('2027-12-31'),
    });
    prisma.courseAttendance.create
      .mockResolvedValueOnce({
        id: 5,
        courseId: 7,
        userId: 12,
        attendedAt: new Date('2026-11-11'),
        user: { name: 'Employee' },
      })
      .mockRejectedValueOnce(
        Object.assign(new Error('duplicate'), { code: 'P2002' }),
      );

    await expect(service.scanAttendance(12, { qrData })).resolves.toMatchObject(
      { id: 5, courseId: 7, userId: 12, employeeName: 'Employee' },
    );
    await expect(service.scanAttendance(12, { qrData })).rejects.toThrow(
      ConflictException,
    );
  });

  it('pays an NFC course purchase from the card wallet', async () => {
    prisma.course.findFirst.mockResolvedValue({ id: 7, fee: 15000 });
    prisma.courseEnrollment.findFirst.mockResolvedValue({
      id: 3,
      status: 'PENDING_PAYMENT',
    });
    nfcPayment.payCourseWithWallet.mockResolvedValue({
      status: 'SUCCESS',
      balanceAfter: '5000.00',
    });

    await expect(
      service.createPayment(
        7,
        12,
        { paymentMethod: 'NFC', receiptNumber: '' },
        undefined as unknown as Express.Multer.File,
      ),
    ).resolves.toMatchObject({ status: 'SUCCESS', balanceAfter: '5000.00' });
    expect(nfcPayment.payCourseWithWallet).toHaveBeenCalledWith(12, 3);
  });

  it('creates a recurring weekly teaching schedule', async () => {
    prisma.course.findFirst.mockResolvedValue({
      id: 7,
      startDate: new Date('2026-11-01'),
      endDate: new Date('2026-11-30'),
    });
    prisma.courseSchedule.create.mockResolvedValue({
      id: 8,
      courseId: 7,
      dayOfWeek: 2,
      startMinute: 600,
      endMinute: 780,
    });

    await expect(
      service.createSchedule(7, {
        dayOfWeek: 2,
        startMinute: 600,
        endMinute: 780,
      }),
    ).resolves.toMatchObject({ id: 8, courseId: 7 });
    await expect(
      service.createSchedule(7, {
        dayOfWeek: 2,
        startMinute: 780,
        endMinute: 600,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects a class QR scan outside its scheduled window', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 12, name: 'Employee' });
    prisma.courseEnrollment.findFirst.mockResolvedValue({ id: 3 });
    prisma.courseQrCode.findFirst.mockResolvedValue({ id: 4, scheduleId: 8 });
    prisma.course.findFirst.mockResolvedValue({
      startDate: new Date('2026-01-01'),
      endDate: new Date('2027-12-31'),
    });
    prisma.courseSchedule.findFirst.mockResolvedValue({
      dayOfWeek: 0,
      startMinute: 600,
      endMinute: 660,
      timezone: 'Asia/Yangon',
      graceMinutes: 15,
      active: true,
    });

    const scheduleQrData = JSON.stringify({
      type: 'course-attendance',
      qrId: 'qr-1',
      courseId: 7,
      scheduleId: 8,
    });
    await expect(
      service.scanAttendance(12, { qrData: scheduleQrData }),
    ).rejects.toThrow('outside the scheduled teaching time');
    expect(prisma.courseAttendance.create).not.toHaveBeenCalled();
  });
});
