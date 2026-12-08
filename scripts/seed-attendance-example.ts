import 'dotenv/config'

import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from 'generated/prisma/client'
import { NfcCardStatus, NfcCardType, NfcDeviceStatus, NfcDeviceType, Role, UserStatus, AttendanceStatus } from 'generated/prisma/enums'
import { Pool } from 'pg'
import { generateKeyPairSync, randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import { YANGON_OFFSET_MINUTES } from '../src/modules/attendance/attendance.constants'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })

async function main() {
  const password = await bcrypt.hash(randomUUID(), 10)
  const employee = await prisma.user.upsert({
    where: { email: 'attendance.example@meterpayment.local' },
    update: { name: 'Example Attendance Employee', role: Role.EMPLOYEE, status: UserStatus.ACTIVE },
    create: {
      name: 'Example Attendance Employee',
      email: 'attendance.example@meterpayment.local',
      password,
      role: Role.EMPLOYEE,
      status: UserStatus.ACTIVE,
    },
  })

  const keyPair = generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  })
  const device = await prisma.nfcDevice.upsert({
    where: { deviceCode: 'ATTENDANCE-EXAMPLE-01' },
    update: {},
    create: {
      deviceCode: 'ATTENDANCE-EXAMPLE-01',
      name: 'Example attendance reader',
      deviceType: NfcDeviceType.ATTENDANCE,
      status: NfcDeviceStatus.ACTIVE,
      location: 'Example office',
      publicKey: keyPair.publicKey,
    },
  })

  const card = await prisma.nfcCard.upsert({
    where: { cardIdentifier: 'CARD-EXAMPLE-ATTENDANCE-001' },
    update: { userId: employee.id, cardType: NfcCardType.EMPLOYEE, status: NfcCardStatus.ACTIVE, expiresAt: null },
    create: {
      cardIdentifier: 'CARD-EXAMPLE-ATTENDANCE-001',
      cardType: NfcCardType.EMPLOYEE,
      userId: employee.id,
      status: NfcCardStatus.ACTIVE,
    },
  })

  const now = new Date()
  const offsetMs = YANGON_OFFSET_MINUTES * 60_000
  const workDate = new Date(now.getTime() + offsetMs)
  workDate.setUTCHours(0, 0, 0, 0)
  const existing = await prisma.attendanceSession.findFirst({
    where: { userId: employee.id, deviceId: device.id, workDate, deletedAt: null },
  })
  const session = existing ?? await prisma.attendanceSession.create({
    data: {
      userId: employee.id,
      deviceId: device.id,
      workDate,
      checkInAt: new Date(Math.max(now.getTime() - 60 * 60 * 1000, workDate.getTime() - offsetMs)),
      checkOutAt: now,
      status: AttendanceStatus.CLOSED,
    },
  })

  console.log(JSON.stringify({
    employee: { id: employee.id, name: employee.name, email: employee.email },
    card: { id: card.id, cardIdentifier: card.cardIdentifier, cardPublicId: card.publicId },
    device: { id: device.id, deviceCode: device.deviceCode },
    attendanceSession: { id: session.id, workDate: session.workDate, status: session.status },
    qrAttendancePayload: {
      cardPublicId: card.publicId,
      deviceId: device.id,
      requestId: '<generate-a-new-uuid-per-scan>',
    },
  }, null, 2))
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    await pool.end()
  })
