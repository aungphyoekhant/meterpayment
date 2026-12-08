import type { ApiEnvelope, Paginated } from './api'

// Mirrors generated/prisma/enums.ts — keep in sync with the Prisma schema.
export type Role = 'OWNER' | 'MEMBER' | 'CASHIER' | 'EMPLOYEE'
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

export interface ManagedUser {
  id: number
  name: string
  email: string
  phone: string | null
  role: Role
  status: 'ACTIVE' | 'INACTIVE'
  createdAt: string
  updatedAt: string
}

export interface Course { id: number; title: string; description: string; fee: string; startDate: string; endDate: string; status: 'ACTIVE' | 'INACTIVE'; createdAt: string; updatedAt: string; _count?: { enrollments: number } }
export interface CourseSchedule { id: number; courseId: number; dayOfWeek: number; startMinute: number; endMinute: number }
export interface CourseEnrollment { id: number; courseId: number; userId: number; status: 'PENDING_PAYMENT' | 'ACTIVE' | 'REJECTED'; paymentRef: string | null; enrolledAt: string | null; course: Course; user?: { id: number; name: string; email: string; role: Role } }

/** `RegisterDataDto` — the full user record the register call returns. */
export interface RegisterData extends SessionUser {
  name: string
  phone: string | null
  status: 'ACTIVE' | 'INACTIVE'
  createdAt: string
  updatedAt: string
}

export type LoginResponse = ApiEnvelope<ApiEnvelope<LoginData>>
export type RegisterResponse = ApiEnvelope<ApiEnvelope<RegisterData>>

// ---------------------------------------------------------------- meter

/** `CreateMeterDataDto` returned by the meter endpoints. */
export interface Meter {
  id: number
  meterNumber: string
  memberName: string
  phone: string | null
  /** Optional key: the DTO declares `address?: string | null`. */
  address?: string | null
  status: MeterStatus
  role: Role
  /** Optional key: the DTO declares `userId?: number | null`. */
  userId?: number | null
  createdAt: string
  updatedAt: string
  nfcCards?: Array<Pick<NfcCard, 'id' | 'cardIdentifier' | 'status'>>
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

/**
 * `CreateBillDataDto` — the shape `POST /bills` returns. It differs from the
 * read shape: the service converts the decimals to numbers and adds
 * `totalAmount`, and the payload is wrapped in an extra `data`.
 */
export interface CreatedBill {
  id: number
  meterId: number
  readingId: number
  previousReading: number
  currentReading: number
  usage: number
  unitPrice: number
  amount: number
  totalAmount: number
  dueDate: string
  status: BillStatus
  createdAt: string
  updatedAt: string
}

export type BillCreateResponse = ApiEnvelope<ApiEnvelope<CreatedBill>>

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

/** The two total endpoints answer with a bare number in the envelope. */
export type TotalResponse = ApiEnvelope<number>

// ---------------------------------------------------------------- devices

export type NfcDeviceType = 'PAYMENT_COUNTER' | 'ATTENDANCE'
export type NfcDeviceStatus = 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE'

export interface NfcDevice {
  id: number
  deviceCode: string
  name: string
  deviceType: NfcDeviceType
  location: string | null
  status: NfcDeviceStatus
  lastSeenAt: string | null
  createdAt: string
  updatedAt: string
}

export type NfcDeviceListResponse = ApiEnvelope<Paginated<NfcDevice>>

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

// ---------------------------------------------------------------- NFC

export type NfcCardType = 'CUSTOMER' | 'EMPLOYEE'
export type NfcCardStatus = 'ACTIVE' | 'BLOCKED' | 'LOST' | 'EXPIRED'
export type BillingType = 'PREPAID' | 'POSTPAID'

export interface NfcCard {
  id: number
  meterId: number | null
  publicId: string
  cardIdentifier: string
  cardType: NfcCardType
  status: NfcCardStatus
  userId: number
  userName: string
  issuedAt: string
  blockedAt: string | null
  expiresAt: string | null
  lastUsedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface CardWallet { id: number; balance: string; cardIdentifier: string; publicId: string; cardType?: NfcCardType }
export interface CardTopUpRequest { id: number; amount: string; paymentMethod: PaymentMethod; receiptImage: string; receiptImageUrl?: string; receiptNumber: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; rejectionReason?: string | null; createdAt: string; user?: { id: number; name: string; email: string }; card?: { cardIdentifier: string } }
export interface WalletReconciliation {
  date: string
  totalTopUps: string
  totalDeductions: string
  netFlow: string
  failedDeductionCount: number
  failedDeductionAmount: string
  pendingTopUpCount: number
  ledgerDiscrepancyTotal: string
  ledgerDiscrepancies: Array<{
    walletId: number
    storedBalance: string
    ledgerBalance: string
    difference: string
  }>
}

export type NfcCardListResponse = ApiEnvelope<Paginated<NfcCard>>
export type NfcCardResponse = ApiEnvelope<NfcCard>

export interface CustomerMeterSummary {
  id: number
  meterNumber: string
  billingType: BillingType
  availableBalance?: string
  outstandingAmount?: string
}

export interface NfcPaymentPreviewPrepaid {
  billingType: 'PREPAID'
  meterId: number
  meterNumber: string
  currentBalance: string
  rechargeAmount: string | null
  projectedBalance: string | null
}

export interface NfcPaymentPreviewPostpaid {
  billingType: 'POSTPAID'
  meterId: number
  meterNumber: string
  bills: Array<{
    id: number
    amount: string
    dueDate: string
    status: BillStatus
  }>
}

export type NfcPaymentPreviewResponse = ApiEnvelope<
  NfcPaymentPreviewPrepaid | NfcPaymentPreviewPostpaid
>

export interface CounterPayment {
  id: number
  receiptNumber: string
  amount: string
  paymentMethod: 'CASH'
  status: PaymentStatus
  paidAt: string | null
  billId: number | null
  meterAccountId: number | null
  balance: string | null
}

// ---------------------------------------------------------------- attendance

export type AttendanceStatus = 'OPEN' | 'CLOSED'

export interface AttendanceSession {
  id: number
  userId: number
  employeeName: string
  deviceId: number
  deviceCode: string
  workDate: string
  checkInAt: string
  checkOutAt: string | null
  status: AttendanceStatus
}

export type AttendanceListResponse = ApiEnvelope<Paginated<AttendanceSession>>

export interface AttendanceScanResponse {
  action: 'CHECK_IN' | 'CHECK_OUT'
  sessionId: number
  employee: { id: number; displayName: string }
  workDate: string
  checkInAt: string
  checkOutAt: string | null
}

export interface AttendanceReport {
  from: string
  to: string
  totalSessions: number
  employees: Array<{
    userId: number
    employeeName: string
    totalSessions: number
    closedSessions: number
    openSessions: number
    totalMinutes: number
  }>
}

// ---------------------------------------------------------------- shared

export type { ApiEnvelope, Paginated, PaginationParams } from './api'
