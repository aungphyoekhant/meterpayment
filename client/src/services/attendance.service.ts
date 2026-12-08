import { api } from './api'
import type {
  ApiEnvelope,
  AttendanceListResponse,
  AttendanceReport,
  AttendanceScanResponse,
} from '@/types'

export interface AttendanceQuery {
  page?: number
  limit?: number
  userId?: number
  status?: 'OPEN' | 'CLOSED'
  workDate?: string
}

export interface QrAttendanceScanInput {
  cardPublicId: string
  deviceId: number
  requestId: string
}

export interface UpdateAttendanceInput {
  status: 'OPEN' | 'CLOSED'
}

export const attendanceService = {
  list: (params?: AttendanceQuery) =>
    api.get<AttendanceListResponse>('/attendance', { params }),
  report: (from: string, to: string) =>
    api.get<ApiEnvelope<AttendanceReport>>('/attendance/report', {
      params: { from, to },
    }),
  listMine: (params?: Omit<AttendanceQuery, 'userId'>) =>
    api.get<AttendanceListResponse>('/attendance/me', { params }),
  scanQr: (input: QrAttendanceScanInput) =>
    api.post<ApiEnvelope<AttendanceScanResponse>>('/attendance/qr-scan', input),
  get: (id: number) => api.get<ApiEnvelope<import('@/types').AttendanceSession>>(`/attendance/${id}`),
  update: (id: number, input: UpdateAttendanceInput) =>
    api.patch<ApiEnvelope<import('@/types').AttendanceSession>>(`/attendance/${id}`, input),
  remove: (id: number) => api.delete<ApiEnvelope<{ id: number; deleted: true }>>(`/attendance/${id}`),
}
