import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate } from '@tanstack/react-router'

import { paymentAccountsService } from '@/services/payment-accounts.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { FormPageShell } from '@/components/form-page-shell'
import { FormField } from '@/components/form-field'
import { Input } from '@/components/ui/input'
import { FileUploadButton } from '@/components/file-upload-button'
import type { PaymentAccount } from '@/types'

const schema = z.object({
  paymentMethod: z.enum(['CASH', 'KPAY', 'WAVE', 'CBPAY']),
  accountName: z.string().min(1, 'Account holder is required'),
  accountNumber: z.string().min(1, 'Account number is required'),
})

type Values = z.infer<typeof schema>

export function PaymentAccountFormPage({ account }: { account?: PaymentAccount }) {
  const navigate = useNavigate()
  const editing = Boolean(account)
  const [error, setError] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      paymentMethod: account?.paymentMethod ?? 'CASH',
      accountName: account?.accountName ?? '',
      accountNumber: account?.accountNumber ?? '',
    },
  })

  useEffect(() => {
    if (!account) return
    form.reset({ paymentMethod: account.paymentMethod, accountName: account.accountName, accountNumber: account.accountNumber })
  }, [account, form])

  const save = useApiMutation({
    mutationFn: (values: Values) => editing
      ? paymentAccountsService.update(account!.id, values)
      : paymentAccountsService.create({ ...values, file }),
    successMessage: editing ? 'Payment account updated' : 'Payment account created',
    invalidate: [['payment-accounts']],
    onSuccess: () => void navigate({ to: '/payment-accounts' }),
    onError: (reason) => setError(errorMessage(reason)),
  })

  const submit = form.handleSubmit((values) => {
    if (!editing && !file) {
      setError('QR image is required')
      return
    }
    setError(null)
    save.mutate(values)
  })

  return (
    <FormPageShell
      title={editing ? 'Edit payment account' : 'Create payment account'}
      description={editing ? 'Update this payment channel.' : 'Register a payment channel and upload its QR image.'}
      error={error}
      submitLabel={editing ? 'Save changes' : 'Create account'}
      pending={save.isPending}
      onCancel={() => void navigate({ to: '/payment-accounts' })}
      onSubmit={submit}
    >
      <FormField id="payment-method" label="Payment method" error={form.formState.errors.paymentMethod?.message}>
        <select id="payment-method" className="h-10 w-full rounded-lg border bg-background px-3 text-sm" {...form.register('paymentMethod')}>
          <option value="CASH">Cash</option>
          <option value="KPAY">KPay</option>
          <option value="WAVE">WavePay</option>
          <option value="CBPAY">CB Pay</option>
        </select>
      </FormField>
      <FormField id="account-name" label="Account holder" error={form.formState.errors.accountName?.message}>
        <Input id="account-name" {...form.register('accountName')} />
      </FormField>
      <FormField id="account-number" label="Account number" error={form.formState.errors.accountNumber?.message}>
        <Input id="account-number" {...form.register('accountNumber')} />
      </FormField>
      {!editing ? <FormField id="qr-image" label="QR image" hint="Required for new payment accounts."><FileUploadButton file={file} onChange={setFile} /></FormField> : null}
    </FormPageShell>
  )
}
