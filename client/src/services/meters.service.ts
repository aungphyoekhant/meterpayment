import { api } from './api'
import type { MemberSession } from '@/features/member/session'
import type {
  ApiEnvelope,
  Meter,
  MeterListResponse,
  MeterResponse,
  PaginationParams,
} from '@/types'

export interface CreateMeterInput {
  meterNumber: string
  memberName: string
  phone: string
  address?: string
  billingType?: 'PREPAID' | 'POSTPAID'
}

export type UpdateMeterInput = Partial<Omit<CreateMeterInput, 'billingType'>>

export const metersService = {
  list: (params?: PaginationParams) =>
    api.get<MeterListResponse>('/meters/all', { params }),

  get: (id: number) => api.get<MeterResponse>(`/meters/${id}`),

  create: (input: CreateMeterInput) =>
    api.post<MeterResponse>('/meters/create', input),

  update: (id: number, input: UpdateMeterInput) =>
    api.put<MeterResponse>(`/meters/${id}`, input),

  remove: (id: number) => api.delete(`/meters/${id}`),

  memberLogin: (input: { meterNumber: string; phone: string }) =>
    api.post<ApiEnvelope<Meter & { accessToken: string }>>('/meters/login', input),

  memberCardLogin: (input: { cardIdentifier: string; email: string; password: string }) =>
    api.post<ApiEnvelope<MemberSession>>('/meters/card-login', input),

  connectMemberCard: (input: { cardIdentifier: string; email: string; password: string }) =>
    api.post<ApiEnvelope<MemberSession>>('/meters/connect-card', input),

  /** Downloads the meter sheet as an xlsx blob. */
  export: () => api.get<Blob>('/meters/export', { responseType: 'blob' }),

  /** Uploads a spreadsheet; the backend reads the `file` field. */
  importMeters: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return api.post<ApiEnvelope<{ insertedCount: number }>>('/meters/import', form, {
      // Let the browser set the multipart boundary.
      headers: { 'Content-Type': undefined },
    })
  },
}
