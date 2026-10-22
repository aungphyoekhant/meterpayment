import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'

import { paymentAccountsService } from '@/services/payment-accounts.service'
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

const accountSchema = z.object({
  paymentMethod: z.enum(['CASH', 'KPAY', 'WAVE', 'CBPAY'], {
    error: 'Invalid payment method',
  }),
  accountName: z.string().min(1, 'Account holder is required'),
  accountNumber: z.string().min(1, 'Account number is required'),
})

export type PaymentAccountFormValues = z.infer<typeof accountSchema>

interface PaymentAccountCreateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PaymentAccountCreateDialog({
  open,
  onOpenChange,
}: PaymentAccountCreateDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [qrImage, setQrImage] = useState<File | null>(null)

  const form = useForm<PaymentAccountFormValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: { paymentMethod: 'CASH', accountName: '', accountNumber: '' },
  })

  const create = useApiMutation({
    mutationFn: (input: {
      paymentMethod: string
      accountName: string
      accountNumber: string
      file: File | null
    }) => paymentAccountsService.create(input),
    successMessage: 'Payment account created',
    invalidate: [['payment-accounts']],
    onSuccess: () => {
      setServerError(null)
      setQrImage(null)
      onOpenChange(false)
    },
    onError: (error) => setServerError(errorMessage(error)),
  })

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = form

  const onSubmit = handleSubmit((values) => {
    // The backend rejects an account without a QR image.
    if (!qrImage) {
      setFileError('QR image is required')
      return
    }
    setFileError(null)
    setServerError(null)
    create.mutate({
      paymentMethod: values.paymentMethod,
      accountName: values.accountName,
      accountNumber: values.accountNumber,
      file: qrImage,
    })
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          reset()
          setQrImage(null)
          setFileError(null)
        }
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create payment account</DialogTitle>
          <DialogDescription>
            Register a payment channel account members pay into.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <FormField
            id="pa-method"
            label="Payment method"
            error={errors.paymentMethod?.message}
          >
            <Select
              defaultValue="CASH"
              onValueChange={(value) =>
                setValue('paymentMethod', value as 'CASH', { shouldValidate: true })
              }
            >
              <SelectTrigger id="pa-method" className="w-full">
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
            id="pa-account-name"
            label="Account holder"
            error={errors.accountName?.message}
          >
            <Input id="pa-account-name" {...register('accountName')} />
          </FormField>

          <FormField
            id="pa-account-number"
            label="Account number"
            error={errors.accountNumber?.message}
          >
            <Input id="pa-account-number" {...register('accountNumber')} />
          </FormField>

          <FormField
            id="pa-qr-image"
            label="QR image"
            error={fileError}
            hint="Required by the backend. Shown to members when they pay."
          >
            <FileUploadButton
              file={qrImage}
              onChange={(file) => {
                setQrImage(file)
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
