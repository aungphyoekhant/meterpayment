import { useState } from 'react'

import { useBills } from '@/features/bills/use-bills'
import { PayBillDialog } from '@/features/bills/pay-bill-dialog'
import { getMemberMeter } from '@/features/member/session'
import { BillsTable } from '@/features/bills/bills-table'
import type { BillListItem } from '@/types'
import { CalendarDays, Droplets, Nfc, Receipt, Upload } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/status-badge'
import { MemberWalletPayment } from './member-wallet-payment'

export function MemberBills() {
  const [paying, setPaying] = useState<BillListItem | null>(null)
  const [walletBill, setWalletBill] = useState<BillListItem | null>(null)
  const meter = getMemberMeter()
  const canPayWithWallet = Boolean(meter?.canPayWithNfcWallet)

  const { bills, isLoading, error, refetch } = useBills(meter?.id, true)

  return (
    <div className="space-y-5">
      <Card className="rounded-2xl border-primary/20 bg-primary/[0.04]">
        <CardContent className="flex items-start gap-3 p-4">
          <Receipt aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p className="font-medium">Your meter bills</p>
            <p className="text-sm text-muted-foreground">{canPayWithWallet
              ? 'Pay from your linked NFC wallet or submit a transfer receipt for approval.'
              : 'Submit a transfer receipt for approval, or sign in with your linked NFC card to use its wallet.'}</p>
          </div>
        </CardContent>
      </Card>
      <BillsTable
        bills={bills}
        isLoading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        onPay={setPaying}
        onWalletPay={canPayWithWallet ? setWalletBill : undefined}
        searchPlaceholder="Search by bill, reading or amount…"
        renderCard={(bill) => (
          <article className="flex h-full flex-col overflow-hidden rounded-3xl border bg-card shadow-sm">
            <header className="dashboard-hero space-y-4 p-5 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Receipt aria-hidden="true" className="size-4 text-emerald-200" /> Bill #{bill.id}
                </h2>
                <StatusBadge
                  status={bill.status}
                  label={bill.status.charAt(0) + bill.status.slice(1).toLowerCase()}
                  className={bill.status === 'OVERDUE'
                    ? 'border-0 bg-rose-100 text-rose-900'
                    : 'border-0 bg-white text-emerald-950'}
                />
              </div>
              <div>
                <p className="text-xs font-medium text-emerald-100">Bill amount</p>
                <p className="mt-1 break-words text-3xl font-semibold tracking-tight tabular-nums">
                  {Number(bill.amount).toLocaleString(undefined, { maximumFractionDigits: 2 })}{' '}
                  <span className="text-sm font-medium tracking-normal text-emerald-100">MMK</span>
                </p>
              </div>
            </header>
            <dl className="flex-1 space-y-4 p-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <dt className="flex items-center gap-2 text-muted-foreground"><CalendarDays aria-hidden="true" className="size-4" /> Due date</dt>
                <dd className="font-medium">{new Date(bill.dueDate).toLocaleDateString(undefined, { dateStyle: 'medium' })}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <dt className="flex items-center gap-2 text-muted-foreground"><Droplets aria-hidden="true" className="size-4" /> Consumption</dt>
                <dd className="break-all font-medium tabular-nums">{bill.usage}</dd>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-dashed pt-3">
                <div>
                  <dt className="text-xs text-muted-foreground">Previous reading</dt>
                  <dd className="mt-1 break-all font-medium tabular-nums">{bill.previousReading}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Current reading</dt>
                  <dd className="mt-1 break-all font-medium tabular-nums">{bill.currentReading}</dd>
                </div>
              </div>
            </dl>
            {bill.status !== 'PAID' && bill.status !== 'CANCELLED' ? (
              <footer className="grid gap-2 border-t bg-muted/30 p-4">
                {canPayWithWallet ? (
                  <Button className="h-11" onClick={() => setWalletBill(bill)}>
                    <Nfc aria-hidden="true" /> Pay with NFC wallet
                  </Button>
                ) : null}
                <Button className="h-11" variant={canPayWithWallet ? 'outline' : 'default'} onClick={() => setPaying(bill)}>
                  <Upload aria-hidden="true" /> Submit receipt
                </Button>
              </footer>
            ) : null}
          </article>
        )}
      />

      {walletBill ? <MemberWalletPayment bill={walletBill} onClose={() => setWalletBill(null)} /> : null}
      <PayBillDialog
        bill={paying}
        open={paying != null}
        onOpenChange={(open) => {
          if (!open) setPaying(null)
        }}
      />
    </div>
  )
}
