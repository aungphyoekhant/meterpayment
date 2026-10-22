import { api } from './api'
import type { BillCreateResponse, BillListResponse, BillResponse } from '@/types'

export interface CreateBillInput {
  meterId: number
  readingId: number
  unitPrice: number
  dueDate: string
}

export const billsService = {
  list: (params?: Record<string, string | number | undefined>) =>
    api.get<BillListResponse>('/bills/all', { params }),

  get: (id: number) => api.get<BillResponse>(`/bills/${id}`),

  create: (input: CreateBillInput) => api.post<BillCreateResponse>('/bills', input),
}
