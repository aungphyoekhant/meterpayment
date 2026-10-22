import { api } from './api'
import type { MeterListResponse, MeterResponse, PaginationParams } from '@/types'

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
}
