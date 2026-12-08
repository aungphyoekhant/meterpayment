import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { AttendanceList } from '@/features/attendance/attendance-list'

function AttendancePage() {
  return <div className="space-y-6"><PageHeader title="Attendance" description="Review employee check-ins and check-outs recorded by NFC readers" /><AttendanceList /></div>
}

export const Route = createFileRoute('/(app)/_layout/attendance')({
  component: AttendancePage,
  head: () => ({ meta: [{ title: 'Attendance · Meter Payment' }] }),
})
