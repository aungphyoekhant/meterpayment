import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Bell } from 'lucide-react'

import { notificationsService } from '@/services/notifications.service'
import { ApiError } from '@/services/api-error'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const notificationSchema = z.object({
  meterId: z.number().int().positive('Select a meter'),
  title: z.string().min(1, 'Title is required'),
  message: z.string().min(1, 'Message is required'),
})

export type NotificationFormValues = z.infer<typeof notificationSchema>

export function NotificationSendDialog() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<NotificationFormValues>({
    resolver: zodResolver(notificationSchema),
    defaultValues: { meterId: 0, title: '', message: '' },
  })

  const send = useMutation({
    mutationFn: (input: { meterId: number; title: string; message: string }) =>
      notificationsService.send(input),
    onSuccess: () => {
      setServerError(null)
      setOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['notifications'] })
      toast.success('Notification sent')
    },
    onError: (error) => setServerError(ApiError.from(error)),
  })

  const { register, handleSubmit, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) =>
    send.mutate({
      meterId: values.meterId,
      title: values.title,
      message: values.message,
    }),
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Bell className="mr-2 h-4 w-4" />
          Send notification
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send notification</DialogTitle>
          <DialogDescription>Notify a meter holder about a bill.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p> : null}

          <div className="space-y-2">
            <Label htmlFor="not-meter">Meter</Label>
            <Input id="not-meter" type="number" {...register('meterId', { valueAsNumber: true })} />
            {errors.meterId ? <p className="text-sm text-destructive">{errors.meterId.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="not-title">Title</Label>
            <Input id="not-title" {...register('title')} />
            {errors.title ? <p className="text-sm text-destructive">{errors.title.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="not-message">Message</Label>
            <Input id="not-message" {...register('message')} />
            {errors.message ? <p className="text-sm text-destructive">{errors.message.message}</p> : null}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting || send.isPending}>
              {send.isPending ? 'Sending…' : 'Send'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
