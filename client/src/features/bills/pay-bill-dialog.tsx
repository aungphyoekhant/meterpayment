import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'

import { paymentsService } from '@/services/payments.service'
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
import type { BillListItem } from '@/types'

const paymentSchema = z.object({
  paymentMethod: z.enum(['CASH', 'KPAY', 'WAVE', 'CBPAY'], {
    error: 'Invalid payment method',
  }),
  receiptNumber: z.string().min(1, 'Receipt number is required'),
})

export type MemberPaymentValues = z.infer<typeof paymentSchema>

interface PayBillDialogProps {
  bill: BillListItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PayBillDialog({ bill, open, onOpenChange }: PayBillDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())

  const form = useForm<MemberPaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      paymentMethod: 'CASH',
      receiptNumber: '',
    },
  })

  const pay = useApiMutation({
    mutationFn: (input: {
      billId: number
      paymentMethod: string
      receiptNumber: string
      idempotencyKey: string
      file: File | null
    }) => paymentsService.createPayment(input),
    successMessage: 'Payment submitted for approval',
    invalidate: [['payments'], ['bills']],
    onSuccess: () => {
      setServerError(null)
      setReceiptFile(null)
      onOpenChange(false)
    },
    onError: (error) => setServerError(errorMessage(error)),
  })

  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) => {
    if (!bill) return
    // The backend rejects a payment without a receipt image.
    if (!receiptFile) {
      setFileError('Receipt image is required')
      return
    }
    setFileError(null)
    setServerError(null)
    pay.mutate({
      billId: bill.id,
      paymentMethod: values.paymentMethod,
      receiptNumber: values.receiptNumber,
      idempotencyKey,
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
          setIdempotencyKey(crypto.randomUUID())
        }
        onOpenChange(next)
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Pay bill {bill ? `#${bill.id}` : ''}
          </DialogTitle>
          <DialogDescription>
            {bill
              ? `Amount due ${bill.amount} for ${bill.meter?.memberName ?? `meter ${bill.meterId}`}. The payment is recorded as pending until the office approves it.`
              : undefined}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <FormField
            id="pay-method"
            label="Payment method"
            error={errors.paymentMethod?.message}
            hint="How the money was sent."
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
            hint="The number from the receipt or transfer confirmation."
          >
            <Input id="pay-receipt" {...register('receiptNumber')} />
          </FormField>

          <FormField
            id="pay-receipt-image"
            label="Receipt photo"
            error={fileError}
            hint="Required. Photograph the receipt or the transfer confirmation."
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
            <Button className="w-full sm:w-auto" type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button className="w-full sm:w-auto" type="submit" disabled={isSubmitting || pay.isPending}>
              {pay.isPending ? 'Submitting…' : 'Submit payment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
