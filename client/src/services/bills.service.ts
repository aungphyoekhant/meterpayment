import { api } from './api'
import type { BillCreateResponse, BillListResponse, BillResponse } from '@/types'
import type { ApiEnvelope } from '@/types/api'

export interface CreateBillInput {
  meterId: number
  readingId: number
  unitPrice: number
  dueDate: string
}

export interface BillBatchInput {
  period: string
  unitPrice: string
  dueDate: string
}

interface ReviewedReading {
  id: number
  reading: string
  date: string
}

type BillBatchRow = {
  meterId: number
  meterNumber: string
  memberName: string
} & (
  | { status: 'READY'; opening: ReviewedReading; current: ReviewedReading; usage: string; amount: string }
  | { status: 'SKIPPED'; opening: ReviewedReading | null; current: ReviewedReading | null; reason: string }
)

interface BillBatchPreview {
  previewToken: string
  rows: BillBatchRow[]
}

export const billsService = {
  summary: () => api.get<ApiEnvelope<{ total: number; open: number }>>('/bills/summary'),

  list: (params?: Record<string, string | number | undefined>) =>
    api.get<BillListResponse>('/bills/all', { params }),

  listForMember: (page: number, signal?: AbortSignal) =>
    api.get<BillListResponse>('/bills/member', { params: { page, limit: 100 }, signal }),

  get: (id: number) => api.get<BillResponse>(`/bills/${id}`),

  create: (input: CreateBillInput) => api.post<BillCreateResponse>('/bills', input),

  batchSettings: () => api.get<ApiEnvelope<{ reviewRequired: boolean }>>('/bills/batch/settings'),

  previewBatch: (input: BillBatchInput) =>
    api.post<ApiEnvelope<BillBatchPreview>>('/bills/batch/preview', input),

  issueBatch: (input: BillBatchInput & { previewToken: string }) =>
    api.post<ApiEnvelope<{ issued: { id: number; meterId: number }[] }>>('/bills/batch/issue', input),
}
