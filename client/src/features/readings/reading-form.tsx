import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { readingsService } from '@/services/readings.service'
import { metersService } from '@/services/meters.service'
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

const readingSchema = z.object({
  meterId: z.number().int().positive('Select a meter'),
  reading: z.number().positive('Enter the reading value'),
  readingDate: z.string().min(1, 'Reading date is required'),
})

export type ReadingFormValues = z.infer<typeof readingSchema>

interface CreateReadingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateReadingDialog({ open, onOpenChange }: CreateReadingDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)

  const { data: metersData } = useQuery({
    queryKey: ['meters', 'all'],
    queryFn: () => metersService.list({ limit: 100 }),
  })
  const meters = metersData?.data.data ?? []

  const form = useForm<ReadingFormValues>({
    resolver: zodResolver(readingSchema),
    defaultValues: { meterId: 0, reading: 0, readingDate: '' },
  })

  const create = useApiMutation({
    mutationFn: (input: { meterId: number; reading: number; readingDate: string }) =>
      readingsService.create(input),
    successMessage: 'Reading created',
    invalidate: [['readings'], ['bills']],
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

  const onSubmit = handleSubmit((values) => {
    setServerError(null)
    create.mutate({
      meterId: values.meterId,
      reading: values.reading,
      readingDate: values.readingDate,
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
          <DialogTitle>Create reading</DialogTitle>
          <DialogDescription>Record a new meter reading.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <FormField id="reading-meter" label="Meter" error={errors.meterId?.message}>
            <Select
              value={String(watch('meterId'))}
              onValueChange={(value) =>
                setValue('meterId', Number(value), { shouldValidate: true })
              }
            >
              <SelectTrigger id="reading-meter" className="w-full">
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
            id="reading-value"
            label="Reading value"
            error={errors.reading?.message}
            hint="The value shown on the device. Decimals are allowed."
          >
            <Input
              id="reading-value"
              type="number"
              step="any"
              {...register('reading', { valueAsNumber: true })}
            />
          </FormField>

          <FormField
            id="reading-date"
            label="Reading date"
            error={errors.readingDate?.message}
          >
            <Input id="reading-date" type="date" {...register('readingDate')} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || create.isPending}>
              {create.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
