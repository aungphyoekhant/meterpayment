import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'

import { billsService } from '@/services/bills.service'
import { metersService } from '@/services/meters.service'
import { readingsService } from '@/services/readings.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { FormPageShell } from '@/components/form-page-shell'
import { FormField } from '@/components/form-field'
import { Input } from '@/components/ui/input'

const schema = z.object({
  meterId: z.number().int().positive('Select a meter'),
  readingId: z.number().int().positive('Select a reading'),
  unitPrice: z.number().nonnegative('Unit price cannot be negative'),
  dueDate: z.string().min(1, 'Due date is required'),
})

type Values = z.infer<typeof schema>

export function BillFormPage() {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const meters = useQuery({ queryKey: ['meters', 'all'], queryFn: () => metersService.list({ limit: 100 }) })
  const readings = useQuery({ queryKey: ['readings', 'all'], queryFn: () => readingsService.list({ limit: 100 }) })
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { meterId: 0, readingId: 0, unitPrice: 120, dueDate: '' } })
  const meterId = form.watch('meterId')
  const readingsForMeter = (readings.data?.data.data ?? []).filter((reading) => reading.meterId === meterId)
  const save = useApiMutation({ mutationFn: billsService.create, successMessage: 'Bill created', invalidate: [['bills'], ['payments']], onSuccess: () => void navigate({ to: '/bills' }), onError: (reason) => setError(errorMessage(reason)) })
  const submit = form.handleSubmit((values) => { setError(null); save.mutate(values) })

  return (
    <FormPageShell title="Create bill" description="Create a bill from a meter reading." error={error} submitLabel="Create bill" pending={save.isPending} onCancel={() => void navigate({ to: '/bills' })} onSubmit={submit}>
      <FormField id="bill-meter" label="Meter" error={form.formState.errors.meterId?.message}>
        <select id="bill-meter" className="h-10 w-full rounded-lg border bg-background px-3 text-sm" value={meterId || ''} onChange={(event) => { form.setValue('meterId', Number(event.target.value), { shouldValidate: true }); form.setValue('readingId', 0, { shouldValidate: true }) }}>
          <option value="">Select a meter</option>
          {(meters.data?.data.data ?? []).map((meter) => <option key={meter.id} value={meter.id}>{meter.meterNumber} — {meter.memberName}</option>)}
        </select>
      </FormField>
      <FormField id="bill-reading" label="Reading" error={form.formState.errors.readingId?.message} hint={meterId ? 'Only readings for the selected meter are listed.' : 'Pick a meter first.'}>
        <select id="bill-reading" className="h-10 w-full rounded-lg border bg-background px-3 text-sm" value={form.watch('readingId') || ''} disabled={!meterId} onChange={(event) => form.setValue('readingId', Number(event.target.value), { shouldValidate: true })}>
          <option value="">Select a reading</option>
          {readingsForMeter.map((reading) => <option key={reading.id} value={reading.id}>{reading.reading} — {new Date(reading.readingDate).toLocaleDateString()}</option>)}
        </select>
      </FormField>
      <FormField id="bill-unit-price" label="Unit price" error={form.formState.errors.unitPrice?.message}>
        <Input id="bill-unit-price" type="number" step="any" {...form.register('unitPrice', { valueAsNumber: true })} />
      </FormField>
      <FormField id="bill-due-date" label="Due date" error={form.formState.errors.dueDate?.message}>
        <Input id="bill-due-date" type="date" {...form.register('dueDate')} />
      </FormField>
    </FormPageShell>
  )
}
