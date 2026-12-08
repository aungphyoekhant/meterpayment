import 'dotenv/config'

import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from 'generated/prisma/client'
import {
  AttendanceStatus,
  BillStatus,
  BillingType,
  LedgerEntryType,
  MeterStatus,
  NfcCardStatus,
  NfcCardType,
  NfcDeviceStatus,
  NfcDeviceType,
  PaymentMethod,
  PaymentStatus,
  Role,
  UserStatus,
} from 'generated/prisma/enums'
import { Pool } from 'pg'
import { generateKeyPairSync } from 'node:crypto'
import bcrypt from 'bcrypt'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })

const atUtcMidnight = (daysAgo = 0) => {
  const value = new Date()
  value.setUTCHours(0, 0, 0, 0)
  value.setUTCDate(value.getUTCDate() - daysAgo)
  return value
}

const atUtcHour = (daysAgo: number, hour: number) => {
  const value = atUtcMidnight(daysAgo)
  value.setUTCHours(hour)
  return value
}

async function upsertUser(input: {
  email: string
  name: string
  role: Role
  password: string
  phone?: string
}) {
  const password = await bcrypt.hash(input.password, 10)
  return prisma.user.upsert({
    where: { email: input.email },
    update: { name: input.name, role: input.role, status: UserStatus.ACTIVE, phone: input.phone },
    create: {
      email: input.email,
      name: input.name,
      password,
      phone: input.phone,
      role: input.role,
      status: UserStatus.ACTIVE,
    },
  })
}

async function upsertMeter(input: {
  meterNumber: string
  memberName: string
  phone: string
  address: string
  billingType: BillingType
  userId: number
}) {
  return prisma.meter.upsert({
    where: { meterNumber: input.meterNumber },
    update: {
      memberName: input.memberName,
      phone: input.phone,
      address: input.address,
      billingType: input.billingType,
      userId: input.userId,
      status: MeterStatus.ACTIVE,
      deletedAt: null,
    },
    create: { ...input, role: Role.MEMBER, status: MeterStatus.ACTIVE },
  })
}

async function upsertReadingAndBill(input: {
  meterId: number
  reading: number
  previousReading: number
  readingDate: Date
  unitPrice: number
  dueDate: Date
  status: BillStatus
}) {
  const reading = await prisma.meterReading.upsert({
    where: { meterId_readingDate: { meterId: input.meterId, readingDate: input.readingDate } },
    update: { reading: input.reading, deletedAt: null },
    create: { meterId: input.meterId, reading: input.reading, readingDate: input.readingDate },
  })
  const usage = input.reading - input.previousReading
  return prisma.bill.upsert({
    where: { readingId: reading.id },
    update: {
      meterId: input.meterId,
      previousReading: input.previousReading,
      currentReading: input.reading,
      usage,
      unitPrice: input.unitPrice,
      amount: usage * input.unitPrice,
      dueDate: input.dueDate,
      status: input.status,
      deletedAt: null,
    },
    create: {
      meterId: input.meterId,
      readingId: reading.id,
      previousReading: input.previousReading,
      currentReading: input.reading,
      usage,
      unitPrice: input.unitPrice,
      amount: usage * input.unitPrice,
      dueDate: input.dueDate,
      status: input.status,
    },
  })
}

async function upsertDevice(input: {
  deviceCode: string
  name: string
  deviceType: NfcDeviceType
  location: string
}) {
  const keyPair = generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  })
  return prisma.nfcDevice.upsert({
    where: { deviceCode: input.deviceCode },
    update: {
      name: input.name,
      deviceType: input.deviceType,
      location: input.location,
      status: NfcDeviceStatus.ACTIVE,
      publicKey: keyPair.publicKey,
      deletedAt: null,
    },
    create: { ...input, status: NfcDeviceStatus.ACTIVE, publicKey: keyPair.publicKey },
  })
}

async function upsertCard(input: {
  cardIdentifier: string
  cardType: NfcCardType
  userId: number
}) {
  return prisma.nfcCard.upsert({
    where: { cardIdentifier: input.cardIdentifier },
    update: { cardType: input.cardType, userId: input.userId, status: NfcCardStatus.ACTIVE, deletedAt: null },
    create: { ...input, status: NfcCardStatus.ACTIVE },
  })
}

async function main() {
  const [owner, employee, member, cashier] = await Promise.all([
    upsertUser({ email: 'demo.owner@meterpayment.local', name: 'Demo Owner', role: Role.OWNER, password: 'demo-owner-password' }),
    upsertUser({ email: 'demo.employee@meterpayment.local', name: 'Demo Employee', role: Role.EMPLOYEE, password: 'demo-employee-password', phone: '09000000001' }),
    upsertUser({ email: 'demo.member@meterpayment.local', name: 'Demo Member', role: Role.MEMBER, password: 'demo-member-password', phone: '09000000002' }),
    upsertUser({ email: 'demo.cashier@meterpayment.local', name: 'Demo Cashier', role: Role.CASHIER, password: 'demo-cashier-password', phone: '09000000003' }),
  ])

  const prepaidMeter = await upsertMeter({
    meterNumber: 'MTR-DEMO-001', memberName: member.name, phone: member.phone ?? '09000000002', address: '12 Demo Street', billingType: BillingType.PREPAID, userId: member.id,
  })
  const postpaidMeter = await upsertMeter({
    meterNumber: 'MTR-DEMO-002', memberName: member.name, phone: member.phone ?? '09000000002', address: '12 Demo Street', billingType: BillingType.POSTPAID, userId: member.id,
  })

  await prisma.meterAccount.upsert({
    where: { meterId: prepaidMeter.id },
    update: { balance: 24500, deletedAt: null },
    create: { meterId: prepaidMeter.id, balance: 24500 },
  })
  const postpaidAccount = await prisma.meterAccount.upsert({
    where: { meterId: postpaidMeter.id },
    update: { balance: 0, deletedAt: null },
    create: { meterId: postpaidMeter.id, balance: 0 },
  })

  const unpaidBill = await upsertReadingAndBill({ meterId: postpaidMeter.id, reading: 1320, previousReading: 1200, readingDate: atUtcMidnight(2), unitPrice: 120, dueDate: atUtcMidnight(-10), status: BillStatus.UNPAID })
  const paidBill = await upsertReadingAndBill({ meterId: postpaidMeter.id, reading: 1200, previousReading: 1100, readingDate: atUtcMidnight(35), unitPrice: 120, dueDate: atUtcMidnight(5), status: BillStatus.PAID })

  await prisma.paymentAccount.upsert({ where: { paymentMethod: PaymentMethod.KPAY }, update: { accountName: 'Demo KPay', accountNumber: '09 700 000 001', qrImageKey: 'demo/kpay.png', isActive: true, deletedAt: null }, create: { paymentMethod: PaymentMethod.KPAY, accountName: 'Demo KPay', accountNumber: '09 700 000 001', qrImageKey: 'demo/kpay.png' } })
  await prisma.paymentAccount.upsert({ where: { paymentMethod: PaymentMethod.WAVE }, update: { accountName: 'Demo WavePay', accountNumber: '09 700 000 002', qrImageKey: 'demo/wave.png', isActive: true, deletedAt: null }, create: { paymentMethod: PaymentMethod.WAVE, accountName: 'Demo WavePay', accountNumber: '09 700 000 002', qrImageKey: 'demo/wave.png' } })

  const payment = await prisma.payment.upsert({
    where: { receiptNumber: 'DEMO-RECEIPT-0001' },
    update: { billId: paidBill.id, amount: paidBill.amount, paymentMethod: PaymentMethod.CASH, status: PaymentStatus.APPROVED, paidAt: atUtcHour(30, 10), deletedAt: null },
    create: { billId: paidBill.id, amount: paidBill.amount, paymentMethod: PaymentMethod.CASH, receiptNumber: 'DEMO-RECEIPT-0001', status: PaymentStatus.APPROVED, paidAt: atUtcHour(30, 10) },
  })
  await prisma.accountLedger.upsert({ where: { idempotencyKey: 'DEMO-LEDGER-PAYMENT-0001' }, update: { amount: paidBill.amount, balanceAfter: 0, paymentId: payment.id, note: 'Demo paid postpaid bill' }, create: { accountId: postpaidAccount.id, entryType: LedgerEntryType.CREDIT, amount: paidBill.amount, balanceAfter: 0, paymentId: payment.id, idempotencyKey: 'DEMO-LEDGER-PAYMENT-0001', note: 'Demo paid postpaid bill' } })

  for (const [meterId, title, message, isRead] of [[prepaidMeter.id, 'Low balance reminder', 'Your prepaid balance is ready for review.', false], [postpaidMeter.id, 'Bill available', `Bill #${unpaidBill.id} is awaiting payment.`, false]] as const) {
    const existing = await prisma.notification.findFirst({ where: { meterId, title, deletedAt: null } })
    if (existing) await prisma.notification.update({ where: { id: existing.id }, data: { message, isRead } })
    else await prisma.notification.create({ data: { meterId, title, message, isRead } })
  }

  const paymentDevice = await upsertDevice({ deviceCode: 'PAYMENT-DEMO-01', name: 'Demo payment counter', deviceType: NfcDeviceType.PAYMENT_COUNTER, location: 'Demo service counter' })
  const attendanceDevice = await upsertDevice({ deviceCode: 'ATTENDANCE-DEMO-01', name: 'Demo attendance reader', deviceType: NfcDeviceType.ATTENDANCE, location: 'Demo office entrance' })
  const customerCard = await upsertCard({ cardIdentifier: 'CARD-DEMO-CUSTOMER-001', cardType: NfcCardType.CUSTOMER, userId: member.id })
  const employeeCard = await upsertCard({ cardIdentifier: 'CARD-DEMO-EMPLOYEE-001', cardType: NfcCardType.EMPLOYEE, userId: employee.id })

  const workDate = atUtcMidnight()
  const attendance = await prisma.attendanceSession.upsert({
    where: { id: (await prisma.attendanceSession.findFirst({ where: { userId: employee.id, deviceId: attendanceDevice.id, workDate, deletedAt: null }, select: { id: true } }))?.id ?? -1 },
    update: { checkInAt: atUtcHour(0, 9), checkOutAt: null, status: AttendanceStatus.OPEN, deletedAt: null },
    create: { userId: employee.id, deviceId: attendanceDevice.id, workDate, checkInAt: atUtcHour(0, 9), status: AttendanceStatus.OPEN },
  })

  await prisma.nfcScanLog.upsert({ where: { requestId: 'DEMO-SCAN-ATTENDANCE-0001' }, update: { purpose: 'ATTENDANCE', result: 'SUCCESS', scannedAt: atUtcHour(0, 9), deviceId: attendanceDevice.id, cardId: employeeCard.id, deletedAt: null }, create: { requestId: 'DEMO-SCAN-ATTENDANCE-0001', purpose: 'ATTENDANCE', result: 'SUCCESS', scannedAt: atUtcHour(0, 9), deviceId: attendanceDevice.id, cardId: employeeCard.id } })
  await prisma.nfcScanLog.upsert({ where: { requestId: 'DEMO-SCAN-PAYMENT-0001' }, update: { purpose: 'PAYMENT', result: 'SUCCESS', scannedAt: atUtcHour(1, 11), deviceId: paymentDevice.id, cardId: customerCard.id, deletedAt: null }, create: { requestId: 'DEMO-SCAN-PAYMENT-0001', purpose: 'PAYMENT', result: 'SUCCESS', scannedAt: atUtcHour(1, 11), deviceId: paymentDevice.id, cardId: customerCard.id } })

  console.log(JSON.stringify({
    credentials: {
      owner: { email: owner.email, password: 'demo-owner-password' },
      employee: { email: employee.email, password: 'demo-employee-password' },
      member: { email: member.email, password: 'demo-member-password' },
      cashier: { email: cashier.email, password: 'demo-cashier-password' },
    },
    meters: [prepaidMeter.meterNumber, postpaidMeter.meterNumber],
    bills: [unpaidBill.id, paidBill.id],
    cards: [
      { id: customerCard.id, identifier: customerCard.cardIdentifier, publicId: customerCard.publicId },
      { id: employeeCard.id, identifier: employeeCard.cardIdentifier, publicId: employeeCard.publicId },
    ],
    devices: [paymentDevice.deviceCode, attendanceDevice.deviceCode],
    attendance: { id: attendance.id, status: attendance.status, qrPayload: { cardPublicId: employeeCard.publicId, deviceId: attendanceDevice.id, requestId: 'generate-a-new-uuid-per-scan' } },
  }, null, 2))
}

main().catch((error) => { console.error(error); process.exitCode = 1 }).finally(async () => { await prisma.$disconnect(); await pool.end() })
