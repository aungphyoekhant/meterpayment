import { api } from './api'
import type {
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

  createPayment: (input: {
    billId: number
    paymentMethod: string
    receiptNumber: string
    file: File | null
  }) => {
    if (!input.file) {
      return api.post('/payments', {
        billId: input.billId,
        paymentMethod: input.paymentMethod,
        receiptNumber: input.receiptNumber,
      })
    }

    // The receipt is uploaded as multipart, so the fields go in the body.
    const form = new FormData()
    form.append('billId', String(input.billId))
    form.append('paymentMethod', input.paymentMethod)
    form.append('receiptNumber', input.receiptNumber)
    form.append('transactionImage', input.file)

    return api.post('/payments', form, {
      // Let the browser set the multipart boundary.
      headers: { 'Content-Type': undefined },
    })
  },
}
