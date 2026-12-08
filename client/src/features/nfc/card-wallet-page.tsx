import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, Clock3, History, PlusCircle, Upload } from 'lucide-react'
import { nfcService } from '@/services/nfc.service'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StatusBadge } from '@/components/status-badge'
import { errorMessage, errorStatus, isClientError } from '@/services/api-error'
import { getUser } from '@/features/auth/session'
import { NfcCardFace } from './nfc-card-face'
import { Skeleton } from '@/components/ui/skeleton'

const money = (value: string) => Number(value).toLocaleString(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function CardWalletPage() {
  const user = getUser()
  const wallet = useQuery({
    queryKey: ['card-wallet', 'me', user?.id],
    queryFn: nfcService.myWallet,
    refetchInterval: (query) => query.state.data ? 15_000 : false,
    retry: (failureCount, error) => !isClientError(error) && failureCount < 2,
  })
  const topUps = useQuery({
    queryKey: ['card-wallet-top-ups', 'me', user?.id],
    queryFn: nfcService.myTopUps,
    enabled: wallet.isSuccess,
    refetchInterval: 15_000,
  })
  const [error, setError] = useState<string | null>(null)
  const submit = useApiMutation({
    mutationFn: nfcService.submitTopUp,
    successMessage: 'Top-up request submitted for approval',
    invalidate: [['card-wallet-top-ups', 'me']],
    onError: (reason) => setError(errorMessage(reason)),
  })
  const pendingCount = topUps.data?.data.filter((item) => item.status === 'PENDING').length

  function submitReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const card = wallet.data?.data
    if (!card || submit.isPending) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const file = fields.get('receiptImage')
    const receiptNumber = String(fields.get('receiptNumber') ?? '').trim()
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) {
      setError('Choose a receipt image up to 5 MB.')
      return
    }
    if (!receiptNumber) {
      setError('Enter the receipt number.')
      return
    }
    setError(null)
    submit.mutate({
      cardIdentifier: card.cardIdentifier,
      amount: Number(fields.get('amount')),
      paymentMethod: String(fields.get('paymentMethod')),
      receiptNumber,
      file,
    }, { onSuccess: () => form.reset() })
  }

  if (wallet.isLoading) return <div role="status"><span className="sr-only">Loading card wallet…</span><Skeleton className="h-56 rounded-3xl" /></div>
  if (wallet.isError && errorStatus(wallet.error) !== 404) {
    return <Card><CardContent className="space-y-3"><p role="alert" className="text-destructive">{errorMessage(wallet.error)}</p><Button variant="outline" onClick={() => void wallet.refetch()}>Retry wallet</Button></CardContent></Card>
  }
  if (!wallet.data?.data) return (
    <section aria-label="Set up your NFC wallet" className="grid items-center gap-5 rounded-3xl border bg-muted/40 p-4 sm:p-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
    <NfcCardFace neutral status="Unassigned" />
    <Card className="min-w-0 rounded-2xl border-0 bg-transparent">
      <CardHeader>
        <CardTitle>No active NFC card assigned</CardTitle>
        <CardDescription>My card wallet shows the NFC card assigned to your signed-in account. The wallet starts at 0 MMK when you first open it with an active card.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {user?.role === 'OWNER' ? (
          <div className="flex flex-wrap gap-2">
            <Button asChild className="h-11"><Link to="/nfc/new" search={{ forWallet: true }}>Create a card for me <ArrowUpRight aria-hidden="true" /></Link></Button>
            <Button asChild variant="outline"><Link to="/nfc">Manage existing cards</Link></Button>
          </div>
        ) : <p className="text-sm">Ask the owner to assign an active NFC card to your account, then reload this page.</p>}
        <p className="text-sm text-muted-foreground">For a card linked to a meter, open the wallet from the <Link to="/member/login" className="text-primary underline underline-offset-4">Member portal</Link>.</p>
      </CardContent>
    </Card>
    </section>
  )
  return <div className="space-y-5">
    <section aria-label="NFC card and wallet balance" className="grid items-center gap-5 rounded-3xl border bg-teal-50/60 p-5 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] sm:p-7">
      <NfcCardFace cardIdentifier={wallet.data.data.cardIdentifier} cardType={wallet.data.data.cardType} balance={money(wallet.data.data.balance)} status="Active" neutral />
      <div className="min-w-0 space-y-3">
        <h2 className="text-lg font-semibold text-foreground">Manage balance</h2>
        {pendingCount ? <p className="flex items-center gap-2 text-sm text-foreground"><Clock3 aria-hidden="true" className="size-4 text-primary" />{pendingCount} top-up {pendingCount === 1 ? 'request' : 'requests'} awaiting approval</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button asChild className="h-11"><a href="#wallet-top-up"><PlusCircle aria-hidden="true" /> Request top-up</a></Button>
          <Button asChild variant="outline" className="h-11"><a href="#wallet-history"><History aria-hidden="true" /> View history</a></Button>
        </div>
      </div>
    </section>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
    <Card id="wallet-top-up" className="scroll-mt-24 rounded-2xl">
      <CardHeader>
        <CardTitle>Request a top-up</CardTitle>
        <CardDescription>Upload a transfer receipt. The balance updates after the owner approves it.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submitReceipt} className="grid gap-4 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">Amount (MMK)<Input className="h-11" name="amount" type="number" min="1" max="9999999999.99" step="0.01" required /></label>
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">Payment channel
            <select className="h-11 w-full rounded-xl border bg-card px-3" name="paymentMethod">
              <option value="KPAY">KPay</option><option value="WAVE">WavePay</option><option value="CBPAY">CB Pay</option><option value="CASH">Cash</option>
            </select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-sm font-medium sm:col-span-2">Receipt number<Input className="h-11" name="receiptNumber" maxLength={128} required /></label>
          <label className="grid min-w-0 gap-1.5 rounded-xl border border-dashed bg-muted/30 p-3 text-sm font-medium sm:col-span-2">Receipt image
            <Input className="h-auto min-h-10 bg-card" name="receiptImage" type="file" accept="image/jpeg,image/png,image/webp,image/gif" required />
            <span className="text-xs font-normal text-muted-foreground">JPG, PNG, WebP or GIF, up to 5 MB</span>
          </label>
          {error ? <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p> : null}
          <Button className="h-11 sm:col-span-2 sm:justify-self-start" disabled={submit.isPending}><Upload aria-hidden="true" /> {submit.isPending ? 'Submitting…' : 'Submit top-up request'}</Button>
        </form>
      </CardContent>
    </Card>
    <Card id="wallet-history" className="scroll-mt-24 rounded-2xl">
      <CardHeader><CardTitle className="flex items-center gap-2"><History aria-hidden="true" className="size-4 text-primary" /> Top-up history</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {topUps.isPending ? <p role="status" className="text-muted-foreground">Loading top-up history…</p> : topUps.isError ? (
          <Button variant="outline" onClick={() => void topUps.refetch()}>Retry top-up history</Button>
        ) : topUps.data.data.length === 0 ? (
          <p className="text-muted-foreground">No top-up requests yet. Submit a receipt above to request your first top-up.</p>
        ) : topUps.data.data.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
            <div className="min-w-0">
              <p className="font-medium tabular-nums">{money(item.amount)} MMK · {item.paymentMethod}</p>
              <p className="wrap-anywhere text-xs text-muted-foreground">{item.receiptNumber} · {new Date(item.createdAt).toLocaleString()}</p>
            </div>
            <StatusBadge status={item.status} />
          </div>
        ))}
      </CardContent>
    </Card>
    </div>
  </div>
}
