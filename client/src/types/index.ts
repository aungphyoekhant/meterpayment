import type { ApiEnvelope, Paginated } from './api'

// Mirrors generated/prisma/enums.ts — keep in sync with the Prisma schema.
export type Role = 'OWNER' | 'MEMBER'
export type MeterStatus = 'ACTIVE' | 'INACTIVE'
export type BillStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'CANCELLED'
export type PaymentMethod = 'CASH' | 'KPAY' | 'WAVE' | 'CBPAY'
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

// ---------------------------------------------------------------- session

/** `POST /auth/login` -> `LoginDataDto` */
export interface LoginData {
  access_token: string
  refresh_token: string
  user: SessionUser
}

export interface SessionUser {
  id: number
  email: string
  role: Role
}

export type LoginResponse = ApiEnvelope<ApiEnvelope<LoginData>>
export type RegisterResponse = ApiEnvelope<ApiEnvelope<SessionUser>>

// ---------------------------------------------------------------- meter

/** `CreateMeterDataDto` returned by the meter endpoints. */
export interface Meter {
  id: number
  meterNumber: string
  memberName: string
  phone: string | null
  address: string | null
  status: MeterStatus
  role: Role
  userId: number | null
  createdAt: string
  updatedAt: string
}

export type MeterListResponse = ApiEnvelope<Paginated<Meter> & { source?: 'database' | 'redis_cache' }>
export type MeterResponse = ApiEnvelope<Meter>

/** `POST /meters/login` (member login) returns the whole meter record. */
export type MemberLoginResponse = ApiEnvelope<Meter>

// ---------------------------------------------------------------- reading

export interface MeterReading {
  id: number
  meterId: number
  /** Decimal columns serialise as strings — see api-convention.md §4.3. */
  reading: string
  readingDate: string
  createdAt: string
}

export type ReadingListResponse = ApiEnvelope<Paginated<MeterReading>>
export type ReadingResponse = ApiEnvelope<MeterReading>

// ---------------------------------------------------------------- bill

export interface Bill {
  id: number
  meterId: number
  readingId: number
  /** Raw Prisma rows return Decimal fields as strings. */
  previousReading: string
  currentReading: string
  usage: string
  unitPrice: string
  amount: string
  status: BillStatus
  dueDate: string
  createdAt: string
  updatedAt: string
}

/** `GET /bills/all` embeds the relations the service includes. */
export interface BillListItem extends Bill {
  meter: Meter
  reading: MeterReading
  payments: Payment[]
}

export type BillListResponse = ApiEnvelope<Paginated<BillListItem>>
export type BillResponse = ApiEnvelope<Bill>

// ---------------------------------------------------------------- payment

export interface Payment {
  id: number
  billId: number
  amount: string
  paymentMethod: PaymentMethod
  receiptNumber: string
  transactionImage: string | null
  status: PaymentStatus
  paidAt: string | null
  createdAt: string
  updatedAt: string
}

export type PaymentListResponse = ApiEnvelope<Paginated<Payment>>
export type PaymentResponse = ApiEnvelope<Payment>

// ---------------------------------------------------------------- payment account

export interface PaymentAccount {
  id: number
  paymentMethod: PaymentMethod
  accountName: string
  accountNumber: string
  qrImageKey: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type PaymentAccountListResponse = ApiEnvelope<PaymentAccount[]>

// ---------------------------------------------------------------- notification

export interface Notification {
  id: number
  meterId: number
  title: string
  message: string
  isRead: boolean
  createdAt: string
}

export type NotificationResponse = ApiEnvelope<ApiEnvelope<Notification>>

// ---------------------------------------------------------------- shared

export type { ApiEnvelope, Paginated, PaginationParams } from './api'
