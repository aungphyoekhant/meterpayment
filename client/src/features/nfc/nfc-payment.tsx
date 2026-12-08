import { useState } from 'react'
import type { FormEvent } from 'react'

import { nfcService } from '@/services/nfc.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { CreditCard, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { StatusBadge } from '@/components/status-badge'
import type { NfcPaymentPreviewPrepaid, NfcPaymentPreviewPostpaid } from '@/types'

export function NfcPayment() {
  const [meterId, setMeterId] = useState('')
  const [billId, setBillId] = useState('')
  const [amount, setAmount] = useState('')
  const [preview, setPreview] = useState<NfcPaymentPreviewPrepaid | NfcPaymentPreviewPostpaid | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewPayment = useApiMutation({
    mutationFn: () => nfcService.previewPayment({
      meterId: Number(meterId),
      ...(billId ? { billId: Number(billId) } : {}),
      ...(amount ? { amount: Number(amount) } : {}),
    }),
    onSuccess: (response) => { setPreview(response.data); setError(null) },
    onError: (reason) => setError(errorMessage(reason)),
  })

  const confirm = useApiMutation({
    mutationFn: () => nfcService.confirmPayment({
      meterId: Number(meterId),
      idempotencyKey: crypto.randomUUID(),
      ...(billId ? { billId: Number(billId) } : {}),
      ...(amount ? { amount: Number(amount) } : {}),
    }),
    successMessage: 'NFC counter payment confirmed',
    onSuccess: (response) => { setPreview(null); setError(`Receipt ${response.data.receiptNumber} confirmed for ${response.data.amount}.`) },
    onError: (reason) => setError(errorMessage(reason)),
  })

  const submitPreview = (event: FormEvent) => {
    event.preventDefault()
    if (!Number.isInteger(Number(meterId)) || Number(meterId) <= 0) { setError('Enter a valid meter ID.'); return }
    setError(null)
    previewPayment.mutate()
  }

  return (
    <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <Card className="min-w-0 rounded-2xl">
        <CardHeader className="px-4 sm:px-6"><div className="mb-2 inline-flex w-fit items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary"><CreditCard className="size-3.5" /> Counter payment</div><CardTitle>Start a card payment</CardTitle><CardDescription>Use the customer and meter identified by the authenticated counter reader, then preview before confirming cash collection.</CardDescription></CardHeader>
        <CardContent className="px-4 pb-5 sm:px-6 sm:pb-6">
          <form className="space-y-4" onSubmit={submitPreview}>
            {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
            <label className="flex flex-col gap-1 text-sm font-medium">Meter ID<Input className="h-10" type="number" min="1" value={meterId} onChange={(event) => setMeterId(event.target.value)} placeholder="10" /></label>
            <label className="flex flex-col gap-1 text-sm font-medium">Bill ID (postpaid only)<Input className="h-10" type="number" min="1" value={billId} onChange={(event) => setBillId(event.target.value)} placeholder="Optional" /></label>
            <label className="flex flex-col gap-1 text-sm font-medium">Recharge amount (prepaid only)<Input className="h-10" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Optional" /></label>
            <div className="border-t pt-4"><Button className="w-full sm:w-auto" type="submit" disabled={previewPayment.isPending}>{previewPayment.isPending ? 'Preparing preview…' : 'Preview payment'}</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card className="min-w-0 rounded-2xl">
        <CardHeader className="px-4 sm:px-6"><div className="mb-2 inline-flex w-fit items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"><ShieldCheck className="size-3.5" /> Safe confirmation</div><CardTitle>Payment preview</CardTitle><CardDescription>Preview never moves money. Confirm only after the reader has identified the customer and the cashier has collected cash.</CardDescription></CardHeader>
        <CardContent className="px-4 pb-5 sm:px-6 sm:pb-6">
          {!preview ? <p className="text-sm text-muted-foreground">Enter a meter ID to load the current balance or outstanding bills.</p> : preview.billingType === 'PREPAID' ? (
            <div className="space-y-4"><div><p className="text-sm text-muted-foreground">Meter {preview.meterNumber}</p><p className="text-3xl font-semibold">{preview.currentBalance}</p><p className="text-sm text-muted-foreground">Current balance</p></div><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Recharge</p><p className="font-medium">{preview.rechargeAmount ?? '—'}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Projected balance</p><p className="font-medium">{preview.projectedBalance ?? '—'}</p></div></div><Button className="mt-2 w-full sm:w-auto" onClick={() => confirm.mutate()} disabled={confirm.isPending || !preview.rechargeAmount}>{confirm.isPending ? 'Confirming…' : 'Confirm cash payment'}</Button></div>
          ) : (
            <div className="space-y-4"><div><p className="text-sm text-muted-foreground">Meter {preview.meterNumber}</p><p className="font-medium">Outstanding bills</p></div>{preview.bills.length === 0 ? <p className="text-sm text-muted-foreground">No outstanding bills.</p> : <div className="space-y-2">{preview.bills.map((bill) => <div key={bill.id} className="flex items-center justify-between rounded-lg border p-3"><div><p className="font-medium">Bill #{bill.id}</p><p className="text-xs text-muted-foreground">Due {new Date(bill.dueDate).toLocaleDateString()}</p></div><div className="text-right"><p className="font-medium">{bill.amount}</p><StatusBadge status={bill.status} /></div></div>)}</div>}<Button className="mt-2 w-full sm:w-auto" onClick={() => confirm.mutate()} disabled={confirm.isPending || preview.bills.length === 0}>{confirm.isPending ? 'Confirming…' : 'Confirm cash payment'}</Button></div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
