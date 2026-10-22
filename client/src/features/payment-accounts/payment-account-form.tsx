import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'

import { paymentAccountsService } from '@/services/payment-accounts.service'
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
import { FileUploadButton } from '@/components/file-upload-button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const accountSchema = z.object({
  paymentMethod: z.enum(['CASH', 'KPAY', 'WAVE', 'CBPAY'], { error: 'Invalid payment method' }),
  accountName: z.string().min(1, 'Account holder is required'),
  accountNumber: z.string().min(1, 'Account number is required'),
})

export type PaymentAccountFormValues = z.infer<typeof accountSchema>

export function PaymentAccountCreateDialog() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [qrImage, setQrImage] = useState<File | null>(null)

  const form = useForm<PaymentAccountFormValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: { paymentMethod: 'CASH', accountName: '', accountNumber: '' },
  })

  const create = useMutation({
    mutationFn: (input: {
      paymentMethod: string
      accountName: string
      accountNumber: string
      file: File | null
    }) => paymentAccountsService.create(input),
    onSuccess: () => {
      setServerError(null)
      setOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['payment-accounts'] })
      toast.success('Payment account created')
    },
    onError: (error) => setServerError(ApiError.from(error)),
  })

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) => {
    // The backend rejects an account without a QR image.
    if (!qrImage) {
      setFileError('QR image is required')
      return
    }
    setFileError(null)
    create.mutate({
      paymentMethod: values.paymentMethod,
      accountName: values.accountName,
      accountNumber: values.accountNumber,
      file: qrImage,
    })
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create payment account
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create payment account</DialogTitle>
          <DialogDescription>Register a payment channel account.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p> : null}

          <div className="space-y-2">
            <Label htmlFor="pa-method">Payment method</Label>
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
            <Label htmlFor="pa-account-name">Account holder</Label>
            <Input id="pa-account-name" {...register('accountName')} />
            {errors.accountName ? <p className="text-sm text-destructive">{errors.accountName.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="pa-account-number">Account number</Label>
            <Input id="pa-account-number" {...register('accountNumber')} />
            {errors.accountNumber ? <p className="text-sm text-destructive">{errors.accountNumber.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label>QR image</Label>
            <FileUploadButton file={qrImage} onChange={(file) => { setQrImage(file); setFileError(null) }} />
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
