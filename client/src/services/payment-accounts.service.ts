import { api } from './api'
import type { ApiEnvelope, PaymentAccount, PaymentAccountListResponse } from '@/types'

export interface CreatePaymentAccountInput {
  paymentMethod: 'CASH' | 'KPAY' | 'WAVE' | 'CBPAY'
  accountName: string
  accountNumber: string
}

export const paymentAccountsService = {
  list: () => api.get<PaymentAccountListResponse>('/payment-account'),

  create: (input: {
    paymentMethod: string
    accountName: string
    accountNumber: string
    file: File | null
  }) => {
    if (!input.file) {
      return api.post<ApiEnvelope<PaymentAccount>>('/payment-account', {
        paymentMethod: input.paymentMethod,
        accountName: input.accountName,
        accountNumber: input.accountNumber,
      })
    }

    const form = new FormData()
    form.append('paymentMethod', input.paymentMethod)
    form.append('accountName', input.accountName)
    form.append('accountNumber', input.accountNumber)
    form.append('qrImage', input.file)

    return api.post<ApiEnvelope<PaymentAccount>>('/payment-account', form, {
      headers: { 'Content-Type': undefined },
    })
  },

  get: (id: number) => api.get<ApiEnvelope<PaymentAccount>>(`/payment-account/${id}`),

  update: (id: number, input: Partial<CreatePaymentAccountInput>) =>
    api.patch<ApiEnvelope<PaymentAccount>>(`/payment-account/${id}`, input),
}
