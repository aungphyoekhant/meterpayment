import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, Scale } from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { nfcService } from '@/services/nfc.service'

const money = (value: string) => Number(value).toLocaleString()

export function WalletReconciliation() {
  const query = useQuery({
    queryKey: ['card-wallet-reconciliation'],
    queryFn: () => nfcService.reconciliation(),
    refetchInterval: 60_000,
  })

  if (query.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading reconciliation…</p>
  }
  const data = query.data?.data
  if (!data) {
    return <p className="text-sm text-muted-foreground">Reconciliation is unavailable.</p>
  }

  const items = [
    { label: 'Top-ups', value: data.totalTopUps, icon: ArrowUpCircle, tone: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Deductions', value: data.totalDeductions, icon: ArrowDownCircle, tone: 'text-rose-600 dark:text-rose-400' },
    { label: 'Net flow', value: data.netFlow, icon: Scale, tone: 'text-primary' },
    { label: 'Failed deductions', value: data.failedDeductionAmount, icon: AlertTriangle, tone: 'text-amber-600 dark:text-amber-400', count: data.failedDeductionCount },
  ]

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle>Daily reconciliation · {data.date}</CardTitle>
        <CardDescription>
          Card-wallet cash-in versus deductions in Asia/Yangon. {data.pendingTopUpCount} top-up
          {data.pendingTopUpCount === 1 ? ' request is' : ' requests are'} still pending.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {items.map(({ label, value, icon: Icon, tone, count }) => (
            <div key={label} className="rounded-xl border p-4">
              <div className={`flex items-center gap-2 text-xs font-medium ${tone}`}>
                <Icon className="size-4" />
                {label}
              </div>
              <p className="mt-2 text-2xl font-semibold">{money(value)}</p>
              {count !== undefined ? (
                <p className="text-xs text-muted-foreground">{count} failed attempt(s)</p>
              ) : null}
            </div>
          ))}
        </div>
        {Number(data.ledgerDiscrepancyTotal) !== 0 ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
            <p className="font-medium text-amber-700 dark:text-amber-300">
              Ledger discrepancy: {money(data.ledgerDiscrepancyTotal)} MMK
            </p>
            <ul className="mt-2 space-y-1 text-xs text-amber-700/80 dark:text-amber-200/80">
              {data.ledgerDiscrepancies.map((row) => (
                <li key={row.walletId}>
                  Wallet #{row.walletId}: stored {money(row.storedBalance)}, ledger{' '}
                  {money(row.ledgerBalance)} ({money(row.difference)})
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Every card wallet matches its append-only ledger.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
