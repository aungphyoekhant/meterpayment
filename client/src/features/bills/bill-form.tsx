import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'

import { billsService } from '@/services/bills.service'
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
import { Plus } from 'lucide-react'

const billSchema = z.object({
  meterId: z.number().int().positive('Select a meter'),
  readingId: z.number().int().positive('Select a reading'),
  unitPrice: z.number().min(0, 'Unit price cannot be negative'),
  dueDate: z.string().min(1, 'Due date is required'),
})

export type BillFormValues = z.infer<typeof billSchema>

export function BillCreateDialog() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<BillFormValues>({
    resolver: zodResolver(billSchema),
    defaultValues: { meterId: 0, readingId: 0, unitPrice: 0, dueDate: '' },
  })

  const create = useMutation({
    mutationFn: (input: { meterId: number; readingId: number; unitPrice: number; dueDate: string }) =>
      billsService.create(input),
    onSuccess: () => {
      setServerError(null)
      setOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['bills'] })
      toast.success('Bill created')
    },
    onError: (error) => setServerError(ApiError.from(error)),
  })

  const { register, handleSubmit, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) =>
    create.mutate({
      meterId: values.meterId,
      readingId: values.readingId,
      unitPrice: values.unitPrice,
      dueDate: values.dueDate,
    }),
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create bill
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create bill</DialogTitle>
          <DialogDescription>Bill a reading for a meter.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p> : null}

          <div className="space-y-2">
            <Label htmlFor="bill-meter">Meter</Label>
            <Input id="bill-meter" type="number" {...register('meterId', { valueAsNumber: true })} />
            {errors.meterId ? <p className="text-sm text-destructive">{errors.meterId.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="bill-reading">Reading</Label>
            <Input id="bill-reading" type="number" {...register('readingId', { valueAsNumber: true })} />
            {errors.readingId ? <p className="text-sm text-destructive">{errors.readingId.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="bill-unit-price">Unit price</Label>
            <Input id="bill-unit-price" type="number" step="any" {...register('unitPrice', { valueAsNumber: true })} />
            {errors.unitPrice ? <p className="text-sm text-destructive">{errors.unitPrice.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="bill-due-date">Due date</Label>
            <Input id="bill-due-date" type="date" {...register('dueDate')} />
            {errors.dueDate ? <p className="text-sm text-destructive">{errors.dueDate.message}</p> : null}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting || create.isPending}>
              {create.isPending ? 'Saving…' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
