import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { billsService } from '@/services/bills.service'
import { metersService } from '@/services/meters.service'
import { readingsService } from '@/services/readings.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/form-field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const billSchema = z.object({
  meterId: z.number().int().positive('Select a meter'),
  readingId: z.number().int().positive('Select a reading'),
  unitPrice: z.number().min(0, 'Unit price cannot be negative'),
  dueDate: z.string().min(1, 'Due date is required'),
})

export type BillFormValues = z.infer<typeof billSchema>

interface BillCreateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function BillCreateDialog({ open, onOpenChange }: BillCreateDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)

  const { data: metersData } = useQuery({
    queryKey: ['meters', 'all'],
    queryFn: () => metersService.list({ limit: 100 }),
  })
  const meters = metersData?.data.data ?? []

  const { data: readingsData } = useQuery({
    queryKey: ['readings', 'all'],
    queryFn: () => readingsService.list({ limit: 100 }),
  })
  const readings = readingsData?.data.data ?? []

  const form = useForm<BillFormValues>({
    resolver: zodResolver(billSchema),
    defaultValues: { meterId: 0, readingId: 0, unitPrice: 0, dueDate: '' },
  })

  const create = useApiMutation({
    mutationFn: (input: {
      meterId: number
      readingId: number
      unitPrice: number
      dueDate: string
    }) => billsService.create(input),
    successMessage: 'Bill created',
    invalidate: [['bills'], ['payments']],
    onSuccess: () => {
      setServerError(null)
      onOpenChange(false)
    },
    onError: (error) => setServerError(errorMessage(error)),
  })

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = form

  const selectedMeterId = watch('meterId')
  const readingsForMeter = readings.filter(
    (reading) => reading.meterId === selectedMeterId,
  )

  const onSubmit = handleSubmit((values) => {
    setServerError(null)
    create.mutate({
      meterId: values.meterId,
      readingId: values.readingId,
      unitPrice: values.unitPrice,
      dueDate: values.dueDate,
    })
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create bill</DialogTitle>
          <DialogDescription>
            Bill a reading for a meter. The amount is calculated from the unit
            price.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <FormField id="bill-meter" label="Meter" error={errors.meterId?.message}>
            <Select
              value={String(selectedMeterId)}
              onValueChange={(value) => {
                setValue('meterId', Number(value), { shouldValidate: true })
                // Readings belong to one meter; clear the stale choice.
                setValue('readingId', 0, { shouldValidate: true })
              }}
            >
              <SelectTrigger id="bill-meter" className="w-full">
                <SelectValue placeholder="Select a meter" />
              </SelectTrigger>
              <SelectContent>
                {meters.map((meter) => (
                  <SelectItem key={meter.id} value={String(meter.id)}>
                    {meter.meterNumber} — {meter.memberName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            id="bill-reading"
            label="Reading"
            error={errors.readingId?.message}
            hint={
              selectedMeterId
                ? 'Only readings for the selected meter are listed.'
                : 'Pick a meter first.'
            }
          >
            <Select
              value={String(watch('readingId'))}
              onValueChange={(value) =>
                setValue('readingId', Number(value), { shouldValidate: true })
              }
              disabled={!selectedMeterId}
            >
              <SelectTrigger id="bill-reading" className="w-full">
                <SelectValue placeholder="Select a reading" />
              </SelectTrigger>
              <SelectContent>
                {readingsForMeter.map((reading) => (
                  <SelectItem key={reading.id} value={String(reading.id)}>
                    {reading.reading} — {new Date(reading.readingDate).toLocaleDateString()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            id="bill-unit-price"
            label="Unit price"
            error={errors.unitPrice?.message}
            hint="Price charged per unit of consumption."
          >
            <Input
              id="bill-unit-price"
              type="number"
              step="any"
              {...register('unitPrice', { valueAsNumber: true })}
            />
          </FormField>

          <FormField
            id="bill-due-date"
            label="Due date"
            error={errors.dueDate?.message}
          >
            <Input id="bill-due-date" type="date" {...register('dueDate')} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || create.isPending}>
              {create.isPending ? 'Saving…' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
