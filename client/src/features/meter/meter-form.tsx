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

export function MeterCreateDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<MeterFormValues>({
    resolver: zodResolver(meterSchema),
    defaultValues: { meterNumber: '', memberName: '', phone: '', address: '' },
  })

  const create = useMutation({
    mutationFn: (input: MeterFormValues) => metersService.create(input),
    onSuccess: () => {
      setServerError(null)
      form.reset()
      onOpenChange(false)
      void queryClient.invalidateQueries({ queryKey: ['meters'] })
      toast.success('Meter created')
    },
    onError: (error) => setServerError(ApiError.from(error)),
  })

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form

  const onSubmit = handleSubmit((values) => create.mutate(values))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create meter</DialogTitle>
          <DialogDescription>Meter number, member and installation.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p> : null}

          <div className="space-y-2">
            <Label htmlFor="meter-number">Meter number</Label>
            <Input id="meter-number" {...register('meterNumber')} />
            {errors.meterNumber ? <p className="text-sm text-destructive">{errors.meterNumber.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="member-name">Member name</Label>
            <Input id="member-name" {...register('memberName')} />
            {errors.memberName ? <p className="text-sm text-destructive">{errors.memberName.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" {...register('phone')} />
            {errors.phone ? <p className="text-sm text-destructive">{errors.phone.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Input id="address" {...register('address')} />
          </div>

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
