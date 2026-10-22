import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { notificationsService } from '@/services/notifications.service'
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

const notificationSchema = z.object({
  meterId: z.number().int().positive('Select a meter'),
  title: z.string().min(1, 'Title is required'),
  message: z.string().min(1, 'Message is required'),
})

export type NotificationFormValues = z.infer<typeof notificationSchema>

interface NotificationSendDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function NotificationSendDialog({
  open,
  onOpenChange,
}: NotificationSendDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)

  const { data: metersData } = useQuery({
    queryKey: ['meters', 'all'],
    queryFn: () => metersService.list({ limit: 100 }),
  })
  const meters = metersData?.data.data ?? []

  const form = useForm<NotificationFormValues>({
    resolver: zodResolver(notificationSchema),
    defaultValues: { meterId: 0, title: '', message: '' },
  })

  const send = useApiMutation({
    mutationFn: (input: { meterId: number; title: string; message: string }) =>
      notificationsService.send(input),
    successMessage: 'Notification sent',
    invalidate: [['notifications']],
    onSuccess: () => {
      setServerError(null)
      onOpenChange(false)
    },
    onError: (error) => setServerError(errorMessage(error)),
  })

  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) => {
    setServerError(null)
    send.mutate({
      meterId: values.meterId,
      title: values.title,
      message: values.message,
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
          <DialogTitle>Send notification</DialogTitle>
          <DialogDescription>Notify a meter holder about a bill.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <FormField id="not-meter" label="Meter" error={errors.meterId?.message}>
            <Select
              value={String(watch('meterId'))}
              onValueChange={(value) =>
                setValue('meterId', Number(value), { shouldValidate: true })
              }
            >
              <SelectTrigger id="not-meter" className="w-full">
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

          <FormField id="not-title" label="Title" error={errors.title?.message}>
            <Input id="not-title" {...register('title')} />
          </FormField>

          <FormField id="not-message" label="Message" error={errors.message?.message}>
            <Input id="not-message" {...register('message')} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || send.isPending}>
              {send.isPending ? 'Sending…' : 'Send'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
