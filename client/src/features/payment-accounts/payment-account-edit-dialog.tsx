import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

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
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { PaymentAccount } from '@/types'

const accountSchema = z.object({
  paymentMethod: z.enum(['CASH', 'KPAY', 'WAVE', 'CBPAY'], { error: 'Invalid payment method' }),
  accountName: z.string().min(1, 'Account holder is required'),
  accountNumber: z.string().min(1, 'Account number is required'),
})

export type PaymentAccountFormValues = z.infer<typeof accountSchema>

export function PaymentAccountEditDialog({
  account,
  open,
  onOpenChange,
}: {
  account: PaymentAccount | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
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

  const update = useMutation({
    mutationFn: (input: PaymentAccountFormValues) =>
      paymentAccountsService.update(account!.id, input),
    onSuccess: () => {
      setServerError(null)
      onOpenChange(false)
      void queryClient.invalidateQueries({ queryKey: ['payment-accounts'] })
      toast.success('Payment account updated')
    },
    onError: (error) => setServerError(ApiError.from(error)),
  })

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) => update.mutate(values))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit payment account</DialogTitle>
          <DialogDescription>Update where members pay for this channel.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p> : null}

          <div className="space-y-2">
            <Label htmlFor="pae-method">Payment method</Label>
            <Select
              defaultValue={account?.paymentMethod ?? 'CASH'}
              onValueChange={(v) => setValue('paymentMethod', v as 'CASH', { shouldValidate: true })}
            >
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
            <Label htmlFor="pae-account-name">Account holder</Label>
            <Input id="pae-account-name" {...register('accountName')} />
            {errors.accountName ? <p className="text-sm text-destructive">{errors.accountName.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="pae-account-number">Account number</Label>
            <Input id="pae-account-number" {...register('accountNumber')} />
            {errors.accountNumber ? <p className="text-sm text-destructive">{errors.accountNumber.message}</p> : null}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting || update.isPending}>
              {update.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
