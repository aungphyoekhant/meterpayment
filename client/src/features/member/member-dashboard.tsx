import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Droplets, Wallet } from 'lucide-react'

import { metersService } from '@/services/meters.service'
import { getMemberMeter } from './session'
import { useBills } from '@/features/bills/use-bills'
import { PaymentAccounts } from './payment-accounts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/status-badge'
import { PageHeader } from '@/components/page-header'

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
    <Card>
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
    queryKey: ['meters', 'detail', session?.id],
    queryFn: () => metersService.get(session!.id),
    enabled: session?.id != null,
    staleTime: 60_000,
  })

  const { bills, isLoading: billsLoading } = useBills(getMemberMeter()?.id)

  // Fall back to the record the login returned if the refresh fails.
  const details = meter.data?.data ?? session

  const outstanding = bills
    .filter((bill) => bill.status !== 'PAID')
    .reduce((sum, bill) => sum + Number(bill.amount), 0)
  const paid = bills
    .filter((bill) => bill.status === 'PAID')
    .reduce((sum, bill) => sum + Number(bill.amount), 0)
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard
          title="Outstanding"
          value={outstanding.toLocaleString()}
          hint="Amount still to pay"
          icon={<Wallet className="h-4 w-4" />}
          isLoading={billsLoading}
        />
        <SummaryCard
          title="Paid to date"
          value={paid.toLocaleString()}
          hint="Settled bills"
          icon={<Wallet className="h-4 w-4" />}
          isLoading={billsLoading}
        />
        <SummaryCard
          title="Latest reading"
          value={lastBill ? lastBill.currentReading : '—'}
          hint={lastBill ? `Usage ${lastBill.usage}` : undefined}
          icon={<Droplets className="h-4 w-4" />}
          isLoading={billsLoading}
        />
      </div>

      {details ? (
        <Card>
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

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Where to pay</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Send your payment using one of these accounts, then submit the
            receipt on the bills page.
          </p>
          <PaymentAccounts />
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button asChild>
          <Link to="/member/bills">Go to my bills</Link>
        </Button>
      </div>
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
