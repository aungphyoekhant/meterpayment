import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { paymentsService } from '@/services/payments.service'
import { billsService } from '@/services/bills.service'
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
import { FileUploadButton } from '@/components/file-upload-button'

const paymentSchema = z.object({
  billId: z.number().int().positive('Select a bill'),
  paymentMethod: z.enum(['CASH', 'KPAY', 'WAVE', 'CBPAY'], {
    error: 'Invalid payment method',
  }),
  receiptNumber: z.string().min(1, 'Receipt number is required'),
})

export type PaymentFormValues = z.infer<typeof paymentSchema>

interface PaymentCreateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PaymentCreateDialog({ open, onOpenChange }: PaymentCreateDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [receiptFile, setReceiptFile] = useState<File | null>(null)

  const { data: billsData } = useQuery({
    queryKey: ['bills', 'all'],
    queryFn: () => billsService.list({ limit: 100 }),
  })
  const openBills = (billsData?.data.data ?? []).filter(
    (bill) => bill.status !== 'PAID',
  )

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { billId: 0, paymentMethod: 'CASH', receiptNumber: '' },
  })

  const create = useApiMutation({
    mutationFn: (input: {
      billId: number
      paymentMethod: string
      receiptNumber: string
      file: File | null
    }) => paymentsService.createPayment(input),
    successMessage: 'Payment created',
    invalidate: [['payments'], ['bills']],
    onSuccess: () => {
      setServerError(null)
      setReceiptFile(null)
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
    // The backend rejects a payment without a receipt image.
    if (!receiptFile) {
      setFileError('Receipt image is required')
      return
    }
    setFileError(null)
    setServerError(null)
    create.mutate({
      billId: values.billId,
      paymentMethod: values.paymentMethod,
      receiptNumber: values.receiptNumber,
      file: receiptFile,
    })
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          reset()
          setReceiptFile(null)
          setFileError(null)
        }
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create payment</DialogTitle>
          <DialogDescription>
            Record a payment against a bill and upload the receipt.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <FormField id="pay-bill" label="Bill" error={errors.billId?.message}>
            <Select
              value={String(watch('billId'))}
              onValueChange={(value) =>
                setValue('billId', Number(value), { shouldValidate: true })
              }
            >
              <SelectTrigger id="pay-bill" className="w-full">
                <SelectValue placeholder="Select a bill" />
              </SelectTrigger>
              <SelectContent>
                {openBills.map((bill) => (
                  <SelectItem key={bill.id} value={String(bill.id)}>
                    #{bill.id} — {bill.meter?.memberName ?? `Meter ${bill.meterId}`}{' '}
                    ({bill.amount})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            id="pay-method"
            label="Payment method"
            error={errors.paymentMethod?.message}
          >
            <Select
              defaultValue="CASH"
              onValueChange={(value) =>
                setValue('paymentMethod', value as 'CASH', { shouldValidate: true })
              }
            >
              <SelectTrigger id="pay-method" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {['CASH', 'KPAY', 'WAVE', 'CBPAY'].map((method) => (
                  <SelectItem key={method} value={method}>
                    {method}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            id="pay-receipt"
            label="Receipt number"
            error={errors.receiptNumber?.message}
          >
            <Input id="pay-receipt" {...register('receiptNumber')} />
          </FormField>

          <FormField
            id="pay-receipt-image"
            label="Transaction image"
            error={fileError}
            hint="Required by the backend. A photo of the receipt works."
          >
            <FileUploadButton
              file={receiptFile}
              onChange={(file) => {
                setReceiptFile(file)
                setFileError(null)
              }}
            />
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
