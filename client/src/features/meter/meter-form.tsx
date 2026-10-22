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

interface MeterCreateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function MeterCreateDialog({
  open,
  onOpenChange,
}: MeterCreateDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<MeterFormValues>({
    resolver: zodResolver(meterSchema),
    defaultValues: { meterNumber: '', memberName: '', phone: '', address: '' },
  })

  const create = useApiMutation({
    mutationFn: (input: MeterFormValues) => metersService.create(input),
    successMessage: 'Meter created',
    invalidate: [['meters']],
    onSuccess: () => {
      setServerError(null)
      onOpenChange(false)
    },
    onError: (error) => setServerError(errorMessage(error)),
  })

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) => {
    setServerError(null)
    create.mutate(values)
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
          <DialogTitle>Create meter</DialogTitle>
          <DialogDescription>
            Meter number, member and installation address.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <FormField
            id="meter-number"
            label="Meter number"
            error={errors.meterNumber?.message}
          >
            <Input id="meter-number" {...register('meterNumber')} />
          </FormField>

          <FormField
            id="member-name"
            label="Member name"
            error={errors.memberName?.message}
          >
            <Input id="member-name" {...register('memberName')} />
          </FormField>

          <FormField
            id="phone"
            label="Phone"
            error={errors.phone?.message}
            hint="The number the member is reachable on."
          >
            <Input id="phone" {...register('phone')} />
          </FormField>

          <FormField id="address" label="Address">
            <Input id="address" {...register('address')} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || create.isPending}>
              {create.isPending ? 'Creating…' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
