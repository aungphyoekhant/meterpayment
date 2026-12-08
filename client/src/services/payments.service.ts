import { api } from './api'
import type {
  ApiEnvelope,
  PaymentListResponse,
  PaymentResponse,
  PaginationParams,
  TotalResponse,
} from '@/types'

export const paymentsService = {
  list: (params?: PaginationParams) =>
    api.get<PaymentListResponse>('/payments', { params }),

  get: (id: number) => api.get<PaymentResponse>(`/payments/${id}`),

  total: () => api.get<TotalResponse>('/payments/total'),

  totalForMeter: (meterId: number) =>
    api.get<TotalResponse>(`/payments/meter/${meterId}/total`),

  approve: (id: number) =>
    api.patch<PaymentResponse>(`/payments/${id}/approve`),
  reject: (id: number) =>
    api.patch<PaymentResponse>(`/payments/${id}/reject`),
  remove: (id: number) =>
    api.delete<ApiEnvelope<{ id: number; deleted: true }>>(`/payments/${id}`),

  createPayment: (input: {
    billId: number
    paymentMethod: string
    receiptNumber: string
    idempotencyKey: string
    file: File | null
  }) => {
    if (!input.file) {
      return api.post('/payments', {
        billId: input.billId,
        paymentMethod: input.paymentMethod,
        receiptNumber: input.receiptNumber,
        idempotencyKey: input.idempotencyKey,
      })
    }

    // The receipt is uploaded as multipart, so the fields go in the body.
    const form = new FormData()
    form.append('billId', String(input.billId))
    form.append('paymentMethod', input.paymentMethod)
    form.append('receiptNumber', input.receiptNumber)
    form.append('idempotencyKey', input.idempotencyKey)
    form.append('transactionImage', input.file)

    return api.post('/payments', form, {
      // Let the browser set the multipart boundary.
      headers: { 'Content-Type': undefined },
    })
  },
}
