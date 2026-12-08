import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/page-header'
import { AttendanceEditPage } from '@/features/attendance/attendance-edit-page'
import { attendanceService } from '@/services/attendance.service'

function EditAttendanceRoute() {
  const { id } = Route.useParams()
  const query = useQuery({ queryKey: ['attendance-session', id], queryFn: () => attendanceService.get(Number(id)) })
  return <div className="space-y-6"><PageHeader title="Edit attendance" description="Correct an attendance session" />{query.isLoading ? <p className="text-sm text-muted-foreground">Loading attendance…</p> : query.isError ? <p className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">Could not load this attendance session.</p> : <AttendanceEditPage session={query.data!.data} />}</div>
}

export const Route = createFileRoute('/(app)/_layout/attendance/$id/edit')({ component: EditAttendanceRoute, head: () => ({ meta: [{ title: 'Edit attendance · Meter Payment' }] }) })
