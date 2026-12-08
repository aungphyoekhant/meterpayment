import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormPageShell } from '@/components/form-page-shell'
import { FormField } from '@/components/form-field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { coursesService } from '@/services/courses.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'

const schema = z.object({ title: z.string().min(1), description: z.string().min(1), fee: z.number().min(0), startDate: z.string().min(1), endDate: z.string().min(1), status: z.enum(['ACTIVE', 'INACTIVE']) })
type Values = z.infer<typeof schema>
export function CourseFormPage({ course }: { course?: { id: number; title: string; description: string; fee: string; startDate: string; endDate: string; status: 'ACTIVE' | 'INACTIVE' } }) {
  const navigate = useNavigate(); const [error, setError] = useState<string | null>(null); const editing = Boolean(course)
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { title: course?.title ?? '', description: course?.description ?? '', fee: Number(course?.fee ?? 0), startDate: course?.startDate?.slice(0, 10) ?? '', endDate: course?.endDate?.slice(0, 10) ?? '', status: course?.status ?? 'ACTIVE' } })
  const save = useApiMutation({ mutationFn: (values: Values) => editing ? coursesService.update(course!.id, values) : coursesService.create(values), successMessage: editing ? 'Course updated' : 'Course created', invalidate: [['courses']], onSuccess: () => void navigate({ to: '/courses' }), onError: (reason) => setError(errorMessage(reason)) })
  return <FormPageShell title={editing ? 'Edit course' : 'Create course'} description="Define the class, fee, dates, and enrollment availability." error={error} submitLabel={editing ? 'Save changes' : 'Create course'} pending={save.isPending} onCancel={() => void navigate({ to: '/courses' })} onSubmit={form.handleSubmit((values) => { setError(null); save.mutate(values) })}><FormField id="course-title" label="Course title" error={form.formState.errors.title?.message}><Input id="course-title" {...form.register('title')} placeholder="Workplace safety" /></FormField><FormField id="course-description" label="Description" error={form.formState.errors.description?.message}><Input id="course-description" {...form.register('description')} placeholder="Course overview and outcomes" /></FormField><div className="grid gap-4 sm:grid-cols-2"><FormField id="course-start-date" label="Start date" error={form.formState.errors.startDate?.message}><Input id="course-start-date" type="date" {...form.register('startDate')} /></FormField><FormField id="course-end-date" label="End date" error={form.formState.errors.endDate?.message}><Input id="course-end-date" type="date" {...form.register('endDate')} /></FormField></div><FormField id="course-fee" label="Fee" error={form.formState.errors.fee?.message}><Input id="course-fee" type="number" min="0" step="0.01" {...form.register('fee', { valueAsNumber: true })} /></FormField><FormField id="course-status" label="Status"><Select value={form.watch('status')} onValueChange={(value) => form.setValue('status', value as Values['status'])}><SelectTrigger id="course-status" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ACTIVE">Active</SelectItem><SelectItem value="INACTIVE">Inactive</SelectItem></SelectContent></Select></FormField></FormPageShell>
}
