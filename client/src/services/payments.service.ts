import { api } from './api'
import type {
  PaymentListResponse,
  PaymentResponse,
  PaginationParams,
} from '@/types'

export const paymentsService = {
  list: (params?: PaginationParams) =>
    api.get<PaymentListResponse>('/payments', { params }),

  get: (id: number) => api.get<PaymentResponse>(`/payments/${id}`),

  total: () => api.get<{ data: number }>('/payments/total'),

  totalForMeter: (meterId: number) =>
    api.get<{ data: number }>(`/payments/meter/${meterId}/total`),

  approve: (id: number) =>
    api.patch<PaymentResponse>(`/payments/${id}/approve`),
}
