import { api } from './api'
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
}

export type UpdateMeterInput = Partial<CreateMeterInput>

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
    api.post<ApiEnvelope<Meter>>('/meters/login', input),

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
