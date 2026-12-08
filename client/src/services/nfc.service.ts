import { api } from './api'
import type {
  ApiEnvelope,
  CardTopUpRequest,
  CounterPayment,
  CustomerMeterSummary,
  NfcCardListResponse,
  NfcCardResponse,
  NfcPaymentPreviewResponse,
  PaginationParams,
} from '@/types'

export interface NfcCardHolder { id: number; name: string; role: string }

export interface CreateNfcCardInput {
  publicId?: string
  cardIdentifier: string
  cardType: 'CUSTOMER' | 'EMPLOYEE'
  userId: number
  meterId?: number
  expiresAt?: string
}

export type UpdateNfcCardInput = Omit<Partial<CreateNfcCardInput>, 'expiresAt' | 'meterId'> & {
  expiresAt?: string | null
  meterId?: number | null
}

export interface PreviewNfcPaymentInput {
  meterId: number
  billId?: number
  amount?: number
}

export interface ConfirmNfcPaymentInput extends PreviewNfcPaymentInput {
  idempotencyKey: string
}

export const nfcService = {
  meterWallet: () => api.get<ApiEnvelope<{ cardIdentifier: string; balance: string }>>('/nfc/wallet/member'),
  meterTopUps: () => api.get<ApiEnvelope<Omit<CardTopUpRequest, 'receiptImage'>[]>>('/nfc/wallet/member/top-ups'),
  requestMeterTopUp: (input: FormData) =>
    api.post<ApiEnvelope<{ id: number; status: string }>>('/nfc/wallet/member/top-ups', input, { headers: { 'Content-Type': undefined } }),
  payMemberBill: (billId: number, input: { requestId: string; amount: string }) =>
    api.post<ApiEnvelope<{ success: boolean; message?: string }>>(`/nfc/payments/member/bills/${billId}`, input),
  myEmployeeCard: () => api.get<NfcCardResponse | null>('/nfc/me/card'),
  myEmployeeCardQr: () => api.get<ApiEnvelope<{ publicId: string; dataUrl: string }> | null>('/nfc/me/card/qr'),
  listCards: (params?: PaginationParams) =>
    api.get<NfcCardListResponse>('/nfc/cards', { params }),
  listCardHolders: () => api.get<ApiEnvelope<NfcCardHolder[]>>('/nfc/card-holders'),
  createCard: (input: CreateNfcCardInput) =>
    api.post<NfcCardResponse>('/nfc/cards', input),
  getCard: (id: number) => api.get<NfcCardResponse>(`/nfc/cards/${id}`),
  updateCard: (id: number, input: UpdateNfcCardInput) =>
    api.patch<NfcCardResponse>(`/nfc/cards/${id}`, input),
  deleteCard: (id: number) =>
    api.delete<ApiEnvelope<{ id: number; deleted: true }>>(`/nfc/cards/${id}`),
  updateCardStatus: (id: number, status: NfcCardResponse['data']['status']) =>
    api.patch<NfcCardResponse>(`/nfc/cards/${id}/status`, { status }),
  qrCode: (id: number) =>
    api.get<ApiEnvelope<{ publicId: string; dataUrl: string }>>(`/nfc/cards/${id}/qr`),
  myWallet: () => api.get<ApiEnvelope<import('@/types').CardWallet>>('/nfc/wallet/me'),
  myTopUps: () => api.get<ApiEnvelope<import('@/types').CardTopUpRequest[]>>('/nfc/wallet/top-ups/me'),
  submitTopUp: (input: { cardIdentifier: string; amount: number; paymentMethod: string; receiptNumber: string; file: File }) => {
    const form = new FormData()
    form.append('cardIdentifier', input.cardIdentifier)
    form.append('amount', String(input.amount))
    form.append('paymentMethod', input.paymentMethod)
    form.append('receiptNumber', input.receiptNumber)
    form.append('receiptImage', input.file)
    return api.post<ApiEnvelope<import('@/types').CardTopUpRequest>>('/nfc/wallet/top-ups', form, { headers: { 'Content-Type': undefined } })
  },
  topUps: (status?: 'PENDING' | 'APPROVED' | 'REJECTED') => api.get<ApiEnvelope<import('@/types').CardTopUpRequest[]>>('/nfc/wallet/top-ups', { params: status ? { status } : undefined }),
  reconciliation: (date?: string) => api.get<ApiEnvelope<import('@/types').WalletReconciliation>>('/nfc/wallet/reconciliation', { params: date ? { date } : undefined }),
  approveTopUp: (id: number) => api.patch<ApiEnvelope<unknown>>(`/nfc/wallet/top-ups/${id}/approve`),
  rejectTopUp: (id: number, rejectionReason?: string) => api.patch<ApiEnvelope<unknown>>(`/nfc/wallet/top-ups/${id}/reject`, { rejectionReason }),
  customerMeters: (customerId: number) =>
    api.get<ApiEnvelope<CustomerMeterSummary[]>>(`/nfc/customers/${customerId}/meters`),
  previewPayment: (input: PreviewNfcPaymentInput) =>
    api.post<NfcPaymentPreviewResponse>('/nfc/payments/preview', input),
  confirmPayment: (input: ConfirmNfcPaymentInput) =>
    api.post<ApiEnvelope<CounterPayment>>('/nfc/payments/confirm', input),
}
