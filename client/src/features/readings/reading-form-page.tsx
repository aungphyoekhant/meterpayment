import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'

import { readingsService } from '@/services/readings.service'
import { metersService } from '@/services/meters.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { FormPageShell } from '@/components/form-page-shell'
import { FormField } from '@/components/form-field'
import { Input } from '@/components/ui/input'

const schema = z.object({
  meterId: z.number().int().positive('Select a meter'),
  reading: z.number().positive('Enter the reading value'),
  readingDate: z.string().min(1, 'Reading date is required'),
})

type Values = z.infer<typeof schema>

export function ReadingFormPage() {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const meters = useQuery({ queryKey: ['meters', 'all'], queryFn: () => metersService.list({ limit: 100 }) })
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { meterId: 0, reading: 0, readingDate: '' } })
  const save = useApiMutation({ mutationFn: readingsService.create, successMessage: 'Reading created', invalidate: [['readings'], ['bills']], onSuccess: () => void navigate({ to: '/readings' }), onError: (reason) => setError(errorMessage(reason)) })
  const submit = form.handleSubmit((values) => { setError(null); save.mutate(values) })

  return (
    <FormPageShell title="Create reading" description="Record a meter reading on its own page." error={error} submitLabel="Create reading" pending={save.isPending} onCancel={() => void navigate({ to: '/readings' })} onSubmit={submit}>
      <FormField id="reading-meter" label="Meter" error={form.formState.errors.meterId?.message}>
        <select id="reading-meter" className="h-10 w-full rounded-lg border bg-background px-3 text-sm" value={form.watch('meterId') || ''} onChange={(event) => form.setValue('meterId', Number(event.target.value), { shouldValidate: true })}>
          <option value="">Select a meter</option>
          {(meters.data?.data.data ?? []).map((meter) => <option key={meter.id} value={meter.id}>{meter.meterNumber} — {meter.memberName}</option>)}
        </select>
      </FormField>
      <FormField id="reading-value" label="Reading value" error={form.formState.errors.reading?.message} hint="Decimals are allowed.">
        <Input id="reading-value" type="number" step="any" {...form.register('reading', { valueAsNumber: true })} />
      </FormField>
      <FormField id="reading-date" label="Reading date" error={form.formState.errors.readingDate?.message}>
        <Input id="reading-date" type="date" {...form.register('readingDate')} />
      </FormField>
    </FormPageShell>
  )
}
