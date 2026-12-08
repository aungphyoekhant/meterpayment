import { api } from './api';
import type { ApiEnvelope, Course, CourseSchedule, CourseEnrollment } from '@/types';
export const coursesService = {
  list: (status?: 'ACTIVE' | 'INACTIVE') =>
    api.get<ApiEnvelope<Course[]>>('/courses', {
      params: status ? { status } : undefined,
    }),
  get: (id: number) => api.get<ApiEnvelope<Course>>(`/courses/${id}`),
  create: (input: {
    title: string;
    description: string;
    fee: number;
    status: 'ACTIVE' | 'INACTIVE';
    startDate: string;
    endDate: string;
  }) => api.post<ApiEnvelope<Course>>('/courses', input),
  update: (
    id: number,
    input: Partial<{
      title: string;
      description: string;
      fee: number;
      status: 'ACTIVE' | 'INACTIVE';
      startDate: string;
      endDate: string;
    }>,
  ) => api.patch<ApiEnvelope<Course>>(`/courses/${id}`, input),
  remove: (id: number) =>
    api.delete<ApiEnvelope<{ id: number; deleted: true }>>(`/courses/${id}`),
  enroll: (id: number, paymentRef: string) =>
    api.post<ApiEnvelope<CourseEnrollment>>(`/courses/${id}/enroll`, {
      paymentRef,
    }),
  assign: (courseId: number, userId: number, paymentRef: string) =>
    api.post<ApiEnvelope<CourseEnrollment>>(
      `/courses/${courseId}/assign/${userId}`,
      { paymentRef },
    ),
  mine: () =>
    api.get<ApiEnvelope<CourseEnrollment[]>>('/courses/enrollments/me'),
  enrollments: () =>
    api.get<ApiEnvelope<CourseEnrollment[]>>('/courses/enrollments'),
  approve: (id: number) =>
    api.patch<ApiEnvelope<CourseEnrollment>>(
      `/courses/enrollments/${id}/approve`,
    ),
  reject: (id: number) =>
    api.patch<ApiEnvelope<CourseEnrollment>>(
      `/courses/enrollments/${id}/reject`,
    ),
  createAttendanceQr: (id: number) =>
    api.post<
      ApiEnvelope<{
        publicId: string;
        courseId: number;
        payload: string;
        dataUrl: string;
      }>
    >(`/courses/${id}/attendance-qr`),
  attendance: (id: number) =>
    api.get<ApiEnvelope<CourseAttendance[]>>(`/courses/${id}/attendance`),
  schedules: (id: number) =>
    api.get<ApiEnvelope<CourseSchedule[]>>(`/courses/${id}/schedules`),
  createSchedule: (id: number, input: { dayOfWeek: number; startMinute: number; endMinute: number }) =>
    api.post<ApiEnvelope<CourseSchedule>>(`/courses/${id}/schedules`, input),
  createScheduleAttendanceQr: (scheduleId: number) =>
    api.post<ApiEnvelope<{ publicId: string; courseId: number; scheduleId: number; payload: string; dataUrl: string }>>(`/courses/schedules/${scheduleId}/attendance-qr`),
  scheduleAttendance: (scheduleId: number) =>
    api.get<ApiEnvelope<CourseAttendance[]>>(`/courses/schedules/${scheduleId}/attendance`),
  scanAttendance: (qrData: string) =>
    api.post<ApiEnvelope<CourseAttendance>>('/courses/attendance/scan', {
      qrData,
    }),
  pay: (id: number, input: { paymentMethod: string; receiptNumber: string; file?: File }) => {
    const form = new FormData();
    form.append('paymentMethod', input.paymentMethod);
    form.append('receiptNumber', input.receiptNumber);
    if (input.file) form.append('transactionImage', input.file);
    return api.post<
      ApiEnvelope<{
        status?: string;
        success?: boolean;
        balanceAfter?: string | null;
        message?: string;
      }>
    >(`/courses/${id}/pay`, form, { headers: { 'Content-Type': undefined } });
  },
};

export interface CourseAttendance {
  id: number;
  courseId: number;
  userId: number;
  employeeName: string;
  attendedAt: string;
}
