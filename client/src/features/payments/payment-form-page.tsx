import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'

import { paymentsService } from '@/services/payments.service'
import { billsService } from '@/services/bills.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { FormPageShell } from '@/components/form-page-shell'
import { FormField } from '@/components/form-field'
import { Input } from '@/components/ui/input'
import { FileUploadButton } from '@/components/file-upload-button'

const schema = z.object({
  billId: z.number().int().positive('Select a bill'),
  paymentMethod: z.enum(['CASH', 'KPAY', 'WAVE', 'CBPAY']),
  receiptNumber: z.string().min(1, 'Receipt number is required'),
})

type Values = z.infer<typeof schema>

export function PaymentFormPage() {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const bills = useQuery({ queryKey: ['bills', 'all'], queryFn: () => billsService.list({ limit: 100 }) })
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { billId: 0, paymentMethod: 'CASH', receiptNumber: '' } })
  const openBills = (bills.data?.data.data ?? []).filter((bill) => bill.status !== 'PAID')
  const save = useApiMutation({ mutationFn: (values: Values) => paymentsService.createPayment({ ...values, idempotencyKey, file }), successMessage: 'Payment created', invalidate: [['payments'], ['bills']], onSuccess: () => void navigate({ to: '/payments' }), onError: (reason) => setError(errorMessage(reason)) })
  const submit = form.handleSubmit((values) => { if (!file) { setError('Receipt image is required'); return } setError(null); save.mutate(values) })

  return (
    <FormPageShell title="Create payment" description="Record a payment against an unpaid bill." error={error} submitLabel="Create payment" pending={save.isPending} onCancel={() => void navigate({ to: '/payments' })} onSubmit={submit}>
      <FormField id="payment-bill" label="Bill" error={form.formState.errors.billId?.message}>
        <select id="payment-bill" className="h-10 w-full rounded-lg border bg-background px-3 text-sm" value={form.watch('billId') || ''} onChange={(event) => form.setValue('billId', Number(event.target.value), { shouldValidate: true })}>
          <option value="">Select an unpaid bill</option>
          {openBills.map((bill) => <option key={bill.id} value={bill.id}>#{bill.id} — {bill.meter?.memberName ?? `Meter ${bill.meterId}`} ({bill.amount})</option>)}
        </select>
      </FormField>
      <FormField id="payment-method" label="Payment method">
        <select id="payment-method" className="h-10 w-full rounded-lg border bg-background px-3 text-sm" {...form.register('paymentMethod')}>
          <option value="CASH">Cash</option>
          <option value="KPAY">KPay</option>
          <option value="WAVE">WavePay</option>
          <option value="CBPAY">CB Pay</option>
        </select>
      </FormField>
      <FormField id="receipt-number" label="Receipt number" error={form.formState.errors.receiptNumber?.message}>
        <Input id="receipt-number" {...form.register('receiptNumber')} />
      </FormField>
      <FormField id="receipt-image" label="Receipt image" hint="Required by the backend.">
        <FileUploadButton file={file} onChange={setFile} />
      </FormField>
    </FormPageShell>
  )
}
