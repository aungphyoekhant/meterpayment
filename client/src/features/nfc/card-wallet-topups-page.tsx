import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ArrowUpRight, CheckCircle2, ClipboardCheck, Clock3, Nfc, Receipt, WalletCards, XCircle } from 'lucide-react'
import { nfcService } from '@/services/nfc.service'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmButton } from '@/components/confirm-button'
import { WalletReconciliation } from './wallet-reconciliation'

const formatAmount = (amount: string) =>
  Number(amount).toLocaleString(undefined, { maximumFractionDigits: 2 })

const paymentChannels: Record<string, string> = {
  KPAY: 'KPay',
  WAVE: 'WavePay',
  CBPAY: 'CB Pay',
  CASH: 'Cash',
}

const reviewQueries = [['card-wallet-top-ups'], ['card-wallet-reconciliation']]

const requestStatus = {
  PENDING: { label: 'Pending review', icon: Clock3, tone: 'bg-amber-100 text-amber-950' },
  APPROVED: { label: 'Approved', icon: CheckCircle2, tone: 'bg-emerald-100 text-emerald-950' },
  REJECTED: { label: 'Rejected', icon: XCircle, tone: 'bg-rose-100 text-rose-950' },
}

export function CardWalletTopUpsPage() {
  const [view, setView] = useState<'all' | 'pending'>('all')
  const requests = useQuery({ queryKey: ['card-wallet-top-ups', view], queryFn: () => nfcService.topUps(view === 'pending' ? 'PENDING' : undefined), refetchInterval: 15_000 })
  const approve = useApiMutation({ mutationFn: nfcService.approveTopUp, successMessage: 'Top-up approved and wallet credited', invalidate: reviewQueries })
  const reject = useApiMutation({ mutationFn: (id: number) => nfcService.rejectTopUp(id), successMessage: 'Top-up rejected', invalidate: reviewQueries })
  const rows = requests.data?.data ?? []
  const reviewing = approve.isPending || reject.isPending

  return (
    <div className="space-y-6">
      <section aria-labelledby="top-up-queue" className="dashboard-hero rounded-3xl px-5 py-6 text-white sm:px-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <WalletCards aria-hidden="true" className="mb-3 size-6 text-emerald-200" />
            <h2 id="top-up-queue" className="text-xl font-semibold">{view === 'pending' ? 'Pending review' : 'All top-up requests'}</h2>
            <p className="mt-1 text-sm text-emerald-100">Check each receipt before crediting its NFC wallet.</p>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2">
            <p className="text-xs text-emerald-100">Requests</p>
            <p className="text-3xl font-semibold tabular-nums">{requests.isSuccess ? rows.length : '—'}</p>
          </div>
        </div>
      </section>

      <div role="group" aria-label="Filter top-up requests" className="flex flex-wrap gap-2">
        <Button className="h-10 px-4" variant={view === 'all' ? 'default' : 'outline'} aria-pressed={view === 'all'} onClick={() => setView('all')}>
          All requests
        </Button>
        <Button className="h-10 px-4" variant={view === 'pending' ? 'default' : 'outline'} aria-pressed={view === 'pending'} onClick={() => setView('pending')}>
          Pending review
        </Button>
      </div>

      {requests.isPending ? (
        <div role="status" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <span className="sr-only">Loading top-up requests…</span>
          <Skeleton aria-hidden="true" className="h-64 rounded-2xl" />
          <Skeleton aria-hidden="true" className="h-64 rounded-2xl" />
        </div>
      ) : requests.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-card p-5">
          <p role="alert" className="mb-3 text-sm text-destructive">Could not load top-up requests.</p>
          <Button variant="outline" onClick={() => void requests.refetch()}>Try again</Button>
        </div>
      ) : rows.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-labelledby="top-up-queue">
          {rows.map((item) => {
            const { label, icon: StatusIcon, tone } = requestStatus[item.status]
            const amount = formatAmount(item.amount)

            return (
            <li key={item.id} className="flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-card shadow-sm">
              <header className="dashboard-hero space-y-3 p-4 text-white sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <Receipt aria-hidden="true" className="size-4 text-emerald-200" /> Top-up #{item.id}
                  </h3>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>
                    <StatusIcon aria-hidden="true" className="size-3.5" /> {label}
                  </span>
                </div>
                <p className="break-words text-3xl font-semibold tracking-tight tabular-nums">{amount} <span className="text-sm font-medium tracking-normal text-emerald-100">MMK</span></p>
              </header>
              <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                <div className="min-w-0">
                  <p className="wrap-anywhere font-semibold">{item.user?.name || 'Cardholder unavailable'}</p>
                  <time dateTime={item.createdAt} className="text-xs text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                  </time>
                </div>
                <dl className="grid grid-cols-2 gap-3 rounded-xl border border-dashed p-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Channel</dt>
                    <dd>{paymentChannels[item.paymentMethod] ?? item.paymentMethod}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Receipt number</dt>
                    <dd className="wrap-anywhere">{item.receiptNumber}</dd>
                  </div>
                  {item.card?.cardIdentifier ? (
                    <div className="col-span-2">
                      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Nfc aria-hidden="true" className="size-3.5" /> NFC card ID</dt>
                      <dd className="wrap-anywhere font-mono">{item.card.cardIdentifier}</dd>
                    </div>
                  ) : null}
                </dl>
                {item.status === 'REJECTED' && item.rejectionReason ? (
                  <p className="wrap-anywhere rounded-xl bg-rose-50 p-3 text-sm text-rose-950"><span className="font-semibold">Reason</span> · {item.rejectionReason}</p>
                ) : null}
                {item.receiptImageUrl ? (
                  <Button asChild variant="outline" className="mt-auto h-11 justify-start rounded-xl">
                    <a href={item.receiptImageUrl} target="_blank" rel="noreferrer">
                      <Receipt aria-hidden="true" /> View receipt <ArrowUpRight aria-hidden="true" className="ml-auto" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </Button>
                ) : <p className="mt-auto text-sm text-muted-foreground">Receipt preview unavailable</p>}
              </div>
              {item.status === 'PENDING' ? <div className="flex flex-wrap gap-2 border-t bg-muted/30 p-4">
                <ConfirmButton pending={reviewing} variant="default" size="lg" title="Approve this top-up?" description={`Credit ${amount} MMK after verifying the receipt.`} onConfirm={() => approve.mutate(item.id)}><CheckCircle2 aria-hidden="true" /> Approve</ConfirmButton>
                <ConfirmButton pending={reviewing} variant="outline" size="default" title="Reject this top-up?" description="The wallet will not be credited." onConfirm={() => reject.mutate(item.id)}><XCircle aria-hidden="true" /> Reject</ConfirmButton>
              </div> : null}
            </li>
            )
          })}
        </ul>
      ) : (
        <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
          <ClipboardCheck aria-hidden="true" className="mx-auto mb-3 size-7 text-primary" />
          <p className="font-medium">{view === 'pending' ? 'No pending requests' : 'No top-up requests yet'}</p>
          <p className="mt-1 text-sm text-muted-foreground">New wallet top-ups will appear here for review.</p>
        </div>
      )}

      <WalletReconciliation />
    </div>
  )
}
