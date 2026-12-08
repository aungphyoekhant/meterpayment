import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Wallet } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { StatusBadge } from '@/components/status-badge'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { errorMessage } from '@/services/api-error'
import { nfcService } from '@/services/nfc.service'
import { NfcCardFace } from '@/features/nfc/nfc-card-face'

export function MeterWallet({ meterId, meterNumber }: { meterId: number; meterNumber?: string }) {
  const [formVisible, setFormVisible] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const wallet = useQuery({
    queryKey: ['meter-wallet', meterId],
    queryFn: nfcService.meterWallet,
    refetchInterval: 15_000,
  })
  const topUps = useQuery({
    queryKey: ['meter-wallet-top-ups', meterId],
    queryFn: nfcService.meterTopUps,
    refetchInterval: 15_000,
  })
  const submit = useApiMutation({
    mutationFn: nfcService.requestMeterTopUp,
    successMessage: 'Top-up sent to the owner for review',
    invalidate: [['meter-wallet-top-ups', meterId]],
    onSuccess: () => setFormVisible(false),
    onError: (reason) => setError(errorMessage(reason)),
  })

  function requestTopUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submit.isPending) return
    const fields = new FormData(event.currentTarget)
    const file = fields.get('receiptImage')
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) {
      setError('Select a receipt image up to 5 MB.')
      return
    }
    setError(null)
    submit.mutate(fields)
  }

  return (
    <Card className="rounded-2xl" id="nfc-wallet">
      <CardHeader><CardTitle className="flex items-center gap-2"><Wallet aria-hidden="true" className="size-5 text-primary" /> Linked NFC wallet</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        {wallet.isPending ? <p role="status">Loading wallet…</p> : wallet.isError ? (
          <div><p role="alert">{errorMessage(wallet.error)}</p><Button variant="outline" onClick={() => void wallet.refetch()}>Retry wallet</Button></div>
        ) : (
          <div className="grid items-stretch gap-4 md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
            <NfcCardFace meterNumber={meterNumber} cardIdentifier={wallet.data.data.cardIdentifier} status="Connected" />
            <div className="flex min-w-0 flex-col justify-center gap-4 rounded-2xl border bg-primary/5 p-4 sm:p-5">
              <div>
                <p className="text-sm text-muted-foreground">Available balance</p>
                <p className="break-words text-3xl font-semibold tracking-tight tabular-nums">{Number(wallet.data.data.balance).toLocaleString(undefined, { minimumFractionDigits: 2 })} <span className="text-base">MMK</span></p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="h-11" aria-expanded={formVisible} onClick={() => { setError(null); setFormVisible(!formVisible) }} disabled={submit.isPending}>{formVisible ? 'Close top-up form' : 'Request top-up'}</Button>
                <Button asChild variant="outline" className="h-11"><Link to="/member/bills">Pay a bill</Link></Button>
              </div>
            </div>
          </div>
        )}
        {formVisible && wallet.isSuccess ? (
          <form className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2" onSubmit={requestTopUp}>
            <p className="text-muted-foreground sm:col-span-2">Transfer to one of the payment accounts below, then send your receipt. The balance updates after the owner approves it.</p>
            <label className="space-y-1">Amount (MMK)<Input name="amount" type="number" min="1" max="9999999999.99" step="0.01" required /></label>
            <label className="space-y-1">Payment channel
              <select className="block h-9 w-full rounded-lg border bg-background px-3" name="paymentMethod" required>
                <option value="KPAY">KPay</option><option value="WAVE">WavePay</option><option value="CBPAY">CB Pay</option><option value="CASH">Cash receipt</option>
              </select>
            </label>
            <label className="space-y-1">Receipt number<Input name="receiptNumber" maxLength={128} required /></label>
            <label className="space-y-1">Receipt image<Input name="receiptImage" type="file" accept="image/jpeg,image/png,image/webp,image/gif" required /></label>
            {error ? <p role="alert" className="text-destructive sm:col-span-2">{error}</p> : null}
            <Button className="h-11 sm:w-fit" disabled={submit.isPending}>{submit.isPending ? 'Sending…' : 'Send to owner for approval'}</Button>
          </form>
        ) : null}
        <div className="space-y-2">
          <h2 className="font-semibold">Recent top-up requests</h2>
          {topUps.isPending ? <p role="status">Loading requests…</p> : topUps.isError ? (
            <Button variant="outline" onClick={() => void topUps.refetch()}>Retry loading requests</Button>
          ) : topUps.data.data.length ? (
            <ul className="divide-y rounded-xl border px-3">
              {topUps.data.data.map((item) => (
                <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{Number(item.amount).toLocaleString()} MMK · {item.paymentMethod}</p>
                    <p className="break-all text-xs text-muted-foreground">{item.receiptNumber} · {new Date(item.createdAt).toLocaleDateString()}</p>
                    {item.rejectionReason ? <p className="mt-1 break-words text-sm">{item.rejectionReason}</p> : null}
                  </div>
                  <StatusBadge status={item.status} />
                </li>
              ))}
            </ul>
          ) : <p className="text-muted-foreground">No top-up requests yet.</p>}
        </div>
      </CardContent>
    </Card>
  )
}
