import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, CreditCard, Droplets, Radio, Wallet } from 'lucide-react'

import { metersService } from '@/services/meters.service'
import { getMemberMeter } from './session'
import { useBills } from '@/features/bills/use-bills'
import { PaymentAccounts } from './payment-accounts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/status-badge'
import { PageHeader } from '@/components/page-header'
import { errorMessage } from '@/services/api-error'
import { MeterWallet } from './meter-wallet'
import { MemberCardLoginForm } from './member-card-login-form'
import { NfcCardFace } from '@/features/nfc/nfc-card-face'

function SummaryCard({
  title,
  value,
  hint,
  icon,
  isLoading,
}: {
  title: string
  value: string
  hint?: string
  icon: React.ReactNode
  isLoading: boolean
}) {
  return (
    <Card className="rounded-2xl">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <span className="text-muted-foreground">{icon}</span>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <>
            <p className="text-3xl font-semibold">{value}</p>
            {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}

export function MemberDashboard() {
  const session = getMemberMeter()

  const meter = useQuery({
    queryKey: ['meters', 'member-detail', session?.id],
    queryFn: () => metersService.get(session!.id),
    enabled: session?.id != null,
    staleTime: 60_000,
  })

  const billQuery = useBills(session?.id, true)
  const { bills, isLoading: billsLoading } = billQuery

  // Fall back to the record the login returned if the refresh fails.
  const details = meter.data?.data ?? session

  const openBills = bills.filter((bill) => bill.status !== 'PAID' && bill.status !== 'CANCELLED')
  const settledCount = bills.filter((bill) => bill.status === 'PAID').length
  const lastBill = bills[0]

  return (
    <div className="space-y-6">
      <PageHeader
        title={details ? `Hello, ${details.memberName}` : 'My account'}
        description={
          details
            ? `Meter ${details.meterNumber}`
            : 'Your meter details'
        }
      />

      {session?.canPayWithNfcWallet ? (
        <MeterWallet meterId={session.id} meterNumber={details?.meterNumber} />
      ) : (
        <section aria-label="NFC card and wallet" className="grid items-start gap-4 md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
          <NfcCardFace meterNumber={details?.meterNumber} status="Not connected" />
          <MemberCardLoginForm connecting />
        </section>
      )}

      <section aria-labelledby="member-bill-summary" className="dashboard-hero rounded-3xl p-5 text-white sm:p-8">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Wallet aria-hidden="true" className="mb-4 size-6 text-emerald-200" />
            <h2 id="member-bill-summary" className="text-sm font-medium text-emerald-100">Bills to pay</h2>
            {billsLoading ? (
              <p role="status" className="mt-2 text-sm">Loading bills…</p>
            ) : billQuery.isError ? (
              <div role="status" className="mt-2">
                <p className="text-sm">{errorMessage(billQuery.error)}</p>
                <Button variant="ghost" className="mt-2 h-11 hover:bg-white/15 hover:text-white" disabled={billQuery.isFetching} onClick={() => void billQuery.refetch()}>
                  Try again
                </Button>
              </div>
            ) : (
              <>
                <p className="mt-1 text-5xl font-semibold tracking-tight tabular-nums">{openBills.length.toLocaleString()}</p>
                <p className="mt-2 text-sm text-emerald-100">{openBills.length === 0 ? 'You’re all caught up.' : 'View your bills to check amounts and submit a receipt.'}</p>
              </>
            )}
          </div>
          <Button asChild className="h-11 w-full bg-white px-5 text-emerald-950 hover:bg-emerald-100 sm:w-auto">
            <Link to="/member/bills">View my bills <ArrowUpRight className="size-4" /></Link>
          </Button>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <SummaryCard
          title="Bills paid"
          value={billQuery.isError ? '—' : settledCount.toLocaleString()}
          icon={<Wallet className="h-4 w-4" />}
          isLoading={billsLoading}
        />
        <SummaryCard
          title="Latest billed reading"
          value={!billQuery.isError && lastBill ? lastBill.currentReading : '—'}
          hint={!billQuery.isError && lastBill ? `Usage ${lastBill.usage}` : undefined}
          icon={<Droplets className="h-4 w-4" />}
          isLoading={billsLoading}
        />
      </div>

      {details ? (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle>Meter details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Detail label="Meter number" value={details.meterNumber} />
            <Detail label="Member" value={details.memberName} />
            <Detail label="Phone" value={details.phone ?? '—'} />
            <Detail label="Address" value={details.address ?? '—'} />
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Status</p>
              <StatusBadge status={details.status} />
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card className="rounded-2xl border-primary/20 bg-gradient-to-br from-primary/[0.08] via-card to-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <div><CardTitle>Where to pay</CardTitle><p className="mt-1 text-sm text-muted-foreground">Use a supported payment account, then attach your receipt to the bill.</p></div><CreditCard className="size-5 text-primary" />
        </CardHeader>
        <CardContent className="space-y-4">
          <PaymentAccounts />
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardContent className="flex items-start gap-3">
          <Radio aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <h2 className="font-medium">Pay at a service counter</h2>
            <p className="mt-1 text-sm text-muted-foreground">Use your NFC card at an authorized counter. Check My bills after your payment is processed.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  )
}
