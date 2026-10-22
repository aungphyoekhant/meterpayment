import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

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
import type { PaymentAccount } from '@/types'

const accountSchema = z.object({
  paymentMethod: z.enum(['CASH', 'KPAY', 'WAVE', 'CBPAY'], {
    error: 'Invalid payment method',
  }),
  accountName: z.string().min(1, 'Account holder is required'),
  accountNumber: z.string().min(1, 'Account number is required'),
})

export type PaymentAccountFormValues = z.infer<typeof accountSchema>

interface PaymentAccountEditDialogProps {
  account: PaymentAccount | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PaymentAccountEditDialog({
  account,
  open,
  onOpenChange,
}: PaymentAccountEditDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<PaymentAccountFormValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: { paymentMethod: 'CASH', accountName: '', accountNumber: '' },
  })

  // Load the current values whenever a different account is opened.
  useEffect(() => {
    if (account) {
      form.reset({
        paymentMethod: account.paymentMethod,
        accountName: account.accountName,
        accountNumber: account.accountNumber,
      })
    }
  }, [account, form])

  const update = useApiMutation({
    mutationFn: (input: PaymentAccountFormValues) =>
      paymentAccountsService.update(account!.id, input),
    successMessage: 'Payment account updated',
    invalidate: [['payment-accounts']],
    onSuccess: () => {
      setServerError(null)
      onOpenChange(false)
    },
    onError: (error) => setServerError(errorMessage(error)),
  })

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) => {
    setServerError(null)
    update.mutate(values)
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit payment account</DialogTitle>
          <DialogDescription>Update where members pay for this channel.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <FormField
            id="pae-method"
            label="Payment method"
            error={errors.paymentMethod?.message}
          >
            <Select
              defaultValue={account?.paymentMethod ?? 'CASH'}
              onValueChange={(value) =>
                setValue('paymentMethod', value as 'CASH', { shouldValidate: true })
              }
            >
              <SelectTrigger id="pae-method" className="w-full">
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
            id="pae-account-name"
            label="Account holder"
            error={errors.accountName?.message}
          >
            <Input id="pae-account-name" {...register('accountName')} />
          </FormField>

          <FormField
            id="pae-account-number"
            label="Account number"
            error={errors.accountNumber?.message}
          >
            <Input id="pae-account-number" {...register('accountNumber')} />
          </FormField>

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
