import { createFileRoute, redirect } from '@tanstack/react-router'
import { getUser } from '@/features/auth/session'
import { EmployeeAttendancePage } from '@/features/attendance/employee-attendance-page'

export const Route = createFileRoute('/(app)/_layout/employee/attendance')({
  beforeLoad: () => { if (getUser()?.role !== 'EMPLOYEE') throw redirect({ to: '/dashboard' }) },
  component: EmployeeAttendancePage,
  head: () => ({ meta: [{ title: 'My attendance · Meter Payment' }] }),
})
