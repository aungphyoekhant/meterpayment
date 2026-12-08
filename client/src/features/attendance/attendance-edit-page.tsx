import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from '@tanstack/react-router'

import { attendanceService } from '@/services/attendance.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { FormPageShell } from '@/components/form-page-shell'
import { FormField } from '@/components/form-field'
import type { AttendanceSession } from '@/types'

export function AttendanceEditPage({ session }: { session: AttendanceSession }) {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<{ status: 'OPEN' | 'CLOSED' }>({ defaultValues: { status: session.status } })

  useEffect(() => { form.reset({ status: session.status }) }, [form, session.status])

  const save = useApiMutation({
    mutationFn: (values: { status: 'OPEN' | 'CLOSED' }) => attendanceService.update(session.id, values),
    successMessage: 'Attendance updated',
    invalidate: [['attendance'], ['attendance-report']],
    onSuccess: () => void navigate({ to: '/attendance' }),
    onError: (reason) => setError(errorMessage(reason)),
  })

  return <FormPageShell title="Edit attendance" description={`Correct ${session.employeeName}'s attendance session without a dialog.`} error={error} submitLabel="Save changes" pending={save.isPending} onCancel={() => void navigate({ to: '/attendance' })} onSubmit={form.handleSubmit((values) => { setError(null); save.mutate(values) })}><div className="grid gap-4 rounded-lg border bg-muted/20 p-4 text-sm sm:grid-cols-2"><div><p className="text-muted-foreground">Employee</p><p className="font-medium">{session.employeeName}</p></div><div><p className="text-muted-foreground">Work date</p><p className="font-medium">{session.workDate}</p></div><div><p className="text-muted-foreground">Reader</p><p className="font-medium">{session.deviceCode}</p></div><div><p className="text-muted-foreground">Check in</p><p className="font-medium">{new Date(session.checkInAt).toLocaleString()}</p></div></div><FormField id="attendance-status" label="Status"><select id="attendance-status" className="h-10 w-full rounded-lg border bg-background px-3 text-sm" {...form.register('status')}><option value="OPEN">Open</option><option value="CLOSED">Closed</option></select></FormField></FormPageShell>
}
