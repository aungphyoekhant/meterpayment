import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'

import { meterSchema, type MeterFormValues } from './schemas'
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
import type { Meter } from '@/types'

interface EditMeterDialogProps {
  meter: Meter | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditMeterDialog({ meter, open, onOpenChange }: EditMeterDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<MeterFormValues>({
    resolver: zodResolver(meterSchema),
    defaultValues: {
      meterNumber: meter?.meterNumber ?? '',
      memberName: meter?.memberName ?? '',
      phone: meter?.phone ?? '',
      address: meter?.address ?? '',
    },
  })

  // Load the current values whenever a different meter is opened.
  useEffect(() => {
    if (meter) {
      form.reset({
        meterNumber: meter.meterNumber,
        memberName: meter.memberName,
        phone: meter.phone ?? '',
        address: meter.address ?? '',
      })
    }
  }, [meter, form])

  const update = useApiMutation({
    mutationFn: (input: MeterFormValues) => metersService.update(meter!.id, input),
    successMessage: 'Meter updated',
    invalidate: [['meters']],
    onSuccess: () => {
      setServerError(null)
      onOpenChange(false)
    },
    onError: (error) => setServerError(errorMessage(error)),
  })

  const { register, handleSubmit, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) => {
    setServerError(null)
    update.mutate(values)
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit meter</DialogTitle>
          <DialogDescription>Update the meter and its member details.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <FormField
            id="edit-meter-number"
            label="Meter number"
            error={errors.meterNumber?.message}
          >
            <Input id="edit-meter-number" {...register('meterNumber')} />
          </FormField>

          <FormField
            id="edit-member-name"
            label="Member name"
            error={errors.memberName?.message}
          >
            <Input id="edit-member-name" {...register('memberName')} />
          </FormField>

          <FormField
            id="edit-phone"
            label="Phone"
            error={errors.phone?.message}
          >
            <Input id="edit-phone" {...register('phone')} />
          </FormField>

          <FormField id="edit-address" label="Address">
            <Input id="edit-address" {...register('address')} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || update.isPending}>
              {update.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
