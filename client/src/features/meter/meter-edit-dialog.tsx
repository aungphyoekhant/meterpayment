import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { meterSchema, type MeterFormValues } from './schemas'
import { metersService } from '@/services/meters.service'
import { ApiError } from '@/services/api-error'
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
import { Label } from '@/components/ui/label'
import type { Meter } from '@/types'

interface EditMeterDialogProps {
  meter: Meter | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditMeterDialog({ meter, open, onOpenChange }: EditMeterDialogProps) {
  const queryClient = useQueryClient()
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

  const update = useMutation({
    mutationFn: (input: MeterFormValues) => metersService.update(meter!.id, input),
    onSuccess: () => {
      setServerError(null)
      onOpenChange(false)
      void queryClient.invalidateQueries({ queryKey: ['meters'] })
      toast.success('Meter updated')
    },
    onError: (error) => setServerError(ApiError.from(error)),
  })

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form

  const onSubmit = handleSubmit((values) => update.mutate(values))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit meter</DialogTitle>
          <DialogDescription>Update the meter and its member details.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p> : null}

          <div className="space-y-2">
            <Label htmlFor="edit-meter-number">Meter number</Label>
            <Input id="edit-meter-number" {...register('meterNumber')} />
            {errors.meterNumber ? <p className="text-sm text-destructive">{errors.meterNumber.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-member-name">Member name</Label>
            <Input id="edit-member-name" {...register('memberName')} />
            {errors.memberName ? <p className="text-sm text-destructive">{errors.memberName.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-phone">Phone</Label>
            <Input id="edit-phone" {...register('phone')} />
            {errors.phone ? <p className="text-sm text-destructive">{errors.phone.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-address">Address</Label>
            <Input id="edit-address" {...register('address')} />
          </div>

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
