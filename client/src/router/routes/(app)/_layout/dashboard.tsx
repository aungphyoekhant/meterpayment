import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'

import { metersService } from '@/services/meters.service'
import { paymentsService } from '@/services/payments.service'
import { billsService } from '@/services/bills.service'
import { attendanceService } from '@/services/attendance.service'
import { nfcService } from '@/services/nfc.service'
import { errorMessage } from '@/services/api-error'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/page-header'
import { getUser } from '@/features/auth/session'
import { WorkspaceCarousel } from '@/features/dashboard/workspace-carousel'
import { ArrowUpRight, CreditCard, FileWarning, Gauge, Receipt, Users, WalletCards, type LucideIcon } from 'lucide-react'

function StatCard({
  title,
  value,
  isLoading,
  hint,
  icon: Icon,
  tone,
  to,
}: {
  title: string
  value: string
  isLoading: boolean
  hint?: string
  icon: LucideIcon
  to: '/meters' | '/payments' | '/bills' | '/attendance' | '/nfc'
  tone: 'blue' | 'green' | 'amber' | 'slate' | 'teal' | 'rose'
}) {
  const tones = {
    blue: { surface: 'border-blue-200 bg-blue-50 text-blue-950', icon: 'bg-blue-100 text-blue-800', label: 'text-blue-800' },
    green: { surface: 'border-emerald-200 bg-emerald-50 text-emerald-950', icon: 'bg-emerald-100 text-emerald-800', label: 'text-emerald-800' },
    amber: { surface: 'border-amber-200 bg-amber-50 text-amber-950', icon: 'bg-amber-100 text-amber-800', label: 'text-amber-800' },
    slate: { surface: 'border-slate-200 bg-slate-50 text-slate-950', icon: 'bg-slate-100 text-slate-800', label: 'text-slate-800' },
    teal: { surface: 'border-teal-200 bg-teal-50 text-teal-950', icon: 'bg-teal-100 text-teal-800', label: 'text-teal-800' },
    rose: { surface: 'border-rose-200 bg-rose-50 text-rose-950', icon: 'bg-rose-100 text-rose-800', label: 'text-rose-800' },
  }
  const colors = tones[tone]
  return (
    <Card className="min-w-0 gap-3 rounded-2xl py-4 shadow-sm">
      <CardHeader className="px-4">
        <Link to={to} className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2">
          <span className={`shrink-0 rounded-xl p-2.5 ${colors.icon}`}><Icon aria-hidden="true" className="size-4" /></span>
          <CardTitle className="text-sm font-medium text-foreground">{title}</CardTitle>
          <ArrowUpRight aria-hidden="true" className="ml-auto size-4 shrink-0 text-muted-foreground" />
        </Link>
      </CardHeader>
      <CardContent className="px-4">
        <div className={`rounded-xl border px-3 py-2 ${colors.surface}`}>
        {isLoading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <>
            <p className="break-words text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
            {hint ? <p className={`mt-1 text-xs ${colors.label}`}>{hint}</p> : null}
          </>
        )}
        </div>
      </CardContent>
    </Card>
  )
}

function Dashboard() {
  const role = getUser()?.role

  if (role === 'OWNER') return <OwnerDashboard />

  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard" description="Your workspace shortcuts" />
      <WorkspaceCarousel items={role === 'EMPLOYEE' ? ['myAttendance', 'courses', 'wallet'] : ['readings', 'payments', 'wallet']} />
    </div>
  )
}

function OwnerDashboard() {
  const meters = useQuery({
    queryKey: ['meters', 'dashboard-count'],
    queryFn: () => metersService.list({ limit: 1 }),
  })

  const payments = useQuery({
    queryKey: ['payments', 'recent', { limit: 5 }],
    queryFn: () => paymentsService.list({ limit: 5 }),
  })

  const paymentTotal = useQuery({
    queryKey: ['payments', 'total'],
    queryFn: paymentsService.total,
  })

  const bills = useQuery({
    queryKey: ['bills', 'summary'],
    queryFn: billsService.summary,
  })
  const workDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Yangon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const attendance = useQuery({
    queryKey: ['attendance', 'dashboard', workDate],
    queryFn: () => attendanceService.list({ limit: 1, workDate }),
  })
  const nfcCards = useQuery({
    queryKey: ['nfc-cards', 'dashboard'],
    queryFn: () => nfcService.listCards({ limit: 1 }),
  })

  const recentPayments = payments.data?.data.data ?? []
  const dashboardError =
    meters.error ?? payments.error ?? paymentTotal.error ?? bills.error ?? attendance.error ?? nfcCards.error

  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard" actions={
        <time dateTime={workDate} className="rounded-full border bg-card px-3 py-1 text-sm text-muted-foreground">{new Date(`${workDate}T12:00:00+06:30`).toLocaleDateString(undefined, { dateStyle: 'medium', timeZone: 'Asia/Yangon' })}</time>
      } />

      {dashboardError ? (
        <Card className="border-destructive/30 bg-destructive/[0.03]">
          <CardContent className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium text-destructive">
                Live data is unavailable
              </p>
              <p className="text-sm text-muted-foreground">
                {errorMessage(dashboardError)}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void Promise.all([
                  meters.refetch(),
                  payments.refetch(),
                  paymentTotal.refetch(),
                  bills.refetch(),
                  attendance.refetch(),
                  nfcCards.refetch(),
                ])
              }}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <WorkspaceCarousel items={['record', 'payments', 'attendance', 'topUps']} />

      <div className="space-y-5">
      <section aria-labelledby="dashboard-metrics" className="min-w-0 space-y-3">
        <h2 id="dashboard-metrics" className="text-lg font-semibold text-foreground">Operations overview</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total meters"
          to="/meters"
          value={String(meters.data?.data.meta.total ?? '—')}
          isLoading={meters.isLoading}
          icon={Gauge}
          tone="blue"
        />
        <StatCard
          title="Approved payments"
          to="/payments"
          value={
            paymentTotal.data
              ? `${Number(paymentTotal.data.data).toLocaleString()} MMK`
              : '—'
          }
          isLoading={paymentTotal.isLoading}
          icon={WalletCards}
          tone="green"
        />
        <StatCard
          title="Bills issued"
          to="/bills"
          value={String(bills.data?.data.total ?? '—')}
          isLoading={bills.isLoading}
          icon={Receipt}
          tone="slate"
        />
        <StatCard
          title="Open bills"
          to="/bills"
          value={String(bills.data?.data.open ?? '—')}
          hint="Unpaid, partial, or overdue"
          isLoading={bills.isLoading}
          icon={FileWarning}
          tone="amber"
        />
        <StatCard title="Attendance sessions today" to="/attendance" value={String(attendance.data?.data.meta.total ?? '—')} isLoading={attendance.isLoading} icon={Users} tone="teal" />
        <StatCard title="NFC cards" to="/nfc" value={String(nfcCards.data?.data.meta.total ?? '—')} isLoading={nfcCards.isLoading} icon={CreditCard} tone="rose" />
        </div>
      </section>

      <Card className="rounded-2xl py-3">
        <CardHeader className="flex flex-row items-center justify-between px-4 sm:px-6">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-foreground">
            <CreditCard aria-hidden="true" className="size-5 text-primary" />
            Recent payments
          </CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link to="/payments">View all</Link>
          </Button>
        </CardHeader>
        <CardContent className="px-4 sm:px-6">
          {payments.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : payments.isError ? (
            <p className="text-sm text-muted-foreground">Payments could not be loaded.</p>
          ) : recentPayments.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center"><CreditCard className="mx-auto mb-2 size-5 text-muted-foreground" /><p className="text-sm text-muted-foreground">No payments recorded yet.</p></div>
          ) : (
            <ul className="divide-y rounded-xl border px-3 sm:px-4">
              {recentPayments.map((payment) => (
                <li key={payment.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-teal-50 text-primary"><Receipt aria-hidden="true" className="size-4" /></span>
                    <div>
                      <p className="font-medium">{payment.billId ? `Bill #${payment.billId}` : `Payment #${payment.id}`}</p>
                      <p className="text-xs text-muted-foreground">{payment.paymentMethod}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                    <p className="font-semibold tabular-nums">{Number(payment.amount).toLocaleString()} MMK</p>
                    <StatusBadge status={payment.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      </div>
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/dashboard')({
  component: Dashboard,
  head: () => ({ meta: [{ title: 'Dashboard · Meter Payment' }] }),
})
