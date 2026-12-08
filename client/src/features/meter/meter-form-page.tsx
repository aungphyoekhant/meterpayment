import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate } from '@tanstack/react-router'

import { meterSchema, type MeterFormValues } from './schemas'
import { metersService, type CreateMeterInput } from '@/services/meters.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { FormPageShell } from '@/components/form-page-shell'
import { FormField } from '@/components/form-field'
import { Input } from '@/components/ui/input'
import type { Meter } from '@/types'

const formSchema = meterSchema.extend({
  billingType: z.enum(['POSTPAID', 'PREPAID']).optional(),
})

type MeterFormValuesWithBilling = MeterFormValues & {
  billingType?: 'POSTPAID' | 'PREPAID'
}

interface MeterFormPageProps {
  meter?: Meter
  includeBillingType?: boolean
}

export function MeterFormPage({ meter, includeBillingType = false }: MeterFormPageProps) {
  const navigate = useNavigate()
  const editing = Boolean(meter)
  const [error, setError] = useState<string | null>(null)

  const form = useForm<MeterFormValuesWithBilling>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      meterNumber: meter?.meterNumber ?? '',
      memberName: meter?.memberName ?? '',
      phone: meter?.phone ?? '',
      address: meter?.address ?? '',
      billingType: 'POSTPAID',
    },
  })

  useEffect(() => {
    if (!meter) return
    form.reset({
      meterNumber: meter.meterNumber,
      memberName: meter.memberName,
      phone: meter.phone ?? '',
      address: meter.address ?? '',
      billingType: 'POSTPAID',
    })
  }, [form, meter])

  const save = useApiMutation({
    mutationFn: (values: MeterFormValuesWithBilling) => {
      const input: CreateMeterInput = {
        meterNumber: values.meterNumber,
        memberName: values.memberName,
        phone: values.phone,
        address: values.address,
        ...(includeBillingType ? { billingType: values.billingType } : {}),
      }
      return editing ? metersService.update(meter!.id, input) : metersService.create(input)
    },
    successMessage: editing ? 'Meter updated' : 'Meter created',
    invalidate: [['meters']],
    onSuccess: () => void navigate({ to: '/meters' }),
    onError: (reason) => setError(errorMessage(reason)),
  })

  const submit = form.handleSubmit((values) => {
    setError(null)
    save.mutate(values)
  })

  return (
    <FormPageShell
      title={editing ? 'Edit meter' : 'Create meter'}
      description={editing ? 'Update this meter and its member details.' : 'Register a meter and its member details.'}
      error={error}
      submitLabel={editing ? 'Save changes' : 'Create meter'}
      pending={save.isPending}
      onCancel={() => void navigate({ to: '/meters' })}
      onSubmit={submit}
    >
      <FormField id="meter-number" label="Meter number" error={form.formState.errors.meterNumber?.message}>
        <Input id="meter-number" {...form.register('meterNumber')} />
      </FormField>
      <FormField id="member-name" label="Member name" error={form.formState.errors.memberName?.message}>
        <Input id="member-name" {...form.register('memberName')} />
      </FormField>
      <FormField id="meter-phone" label="Phone" error={form.formState.errors.phone?.message}>
        <Input id="meter-phone" {...form.register('phone')} />
      </FormField>
      <FormField id="meter-address" label="Address">
        <Input id="meter-address" {...form.register('address')} />
      </FormField>
      {includeBillingType ? (
        <FormField id="billing-type" label="Billing type">
          <select id="billing-type" className="h-10 w-full rounded-lg border bg-background px-3 text-sm" {...form.register('billingType')}>
            <option value="POSTPAID">Postpaid</option>
            <option value="PREPAID">Prepaid</option>
          </select>
        </FormField>
      ) : null}
    </FormPageShell>
  )
}
