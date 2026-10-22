import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'

import { paymentsService } from '@/services/payments.service'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FileUploadButton } from '@/components/file-upload-button'

const paymentSchema = z.object({
  billId: z.number().int().positive('Select a bill'),
  paymentMethod: z.enum(['CASH', 'KPAY', 'WAVE', 'CBPAY'], { error: 'Invalid payment method' }),
  receiptNumber: z.string().min(1, 'Receipt number is required'),
})

export type PaymentFormValues = z.infer<typeof paymentSchema>

export function PaymentCreateDialog() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [receiptFile, setReceiptFile] = useState<File | null>(null)

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { billId: 0, paymentMethod: 'CASH', receiptNumber: '' },
  })

  const create = useMutation({
    mutationFn: (input: { billId: number; paymentMethod: string; receiptNumber: string; file: File | null }) =>
      paymentsService.createPayment(input),
    onSuccess: () => {
      setServerError(null)
      setReceiptFile(null)
      setOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['payments'] })
      void queryClient.invalidateQueries({ queryKey: ['bills'] })
      toast.success('Payment created')
    },
    onError: (error) => setServerError(ApiError.from(error)),
  })

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) => {
    // The backend rejects a payment without a receipt image.
    if (!receiptFile) {
      setFileError('Receipt image is required')
      return
    }
    setFileError(null)
    create.mutate({
      billId: values.billId,
      paymentMethod: values.paymentMethod,
      receiptNumber: values.receiptNumber,
      file: receiptFile,
    })
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create payment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create payment</DialogTitle>
          <DialogDescription>Record a payment against a bill and upload the receipt.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p> : null}

          <div className="space-y-2">
            <Label htmlFor="pay-bill">Bill</Label>
            <Input id="pay-bill" type="number" {...register('billId', { valueAsNumber: true })} />
            {errors.billId ? <p className="text-sm text-destructive">{errors.billId.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="pay-method">Payment method</Label>
            <Select defaultValue="CASH" onValueChange={(v) => setValue('paymentMethod', v as 'CASH')}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {['CASH', 'KPAY', 'WAVE', 'CBPAY'].map((method) => (
                  <SelectItem key={method} value={method}>{method}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.paymentMethod ? <p className="text-sm text-destructive">{errors.paymentMethod.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="pay-receipt">Receipt number</Label>
            <Input id="pay-receipt" {...register('receiptNumber')} />
            {errors.receiptNumber ? <p className="text-sm text-destructive">{errors.receiptNumber.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label>Transaction image</Label>
            <FileUploadButton file={receiptFile} onChange={(file) => { setReceiptFile(file); setFileError(null) }} />
            {fileError ? <p className="text-sm text-destructive">{fileError}</p> : null}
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
