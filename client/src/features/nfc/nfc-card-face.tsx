import { Gauge, Nfc, UserRound } from 'lucide-react'
import type { NfcCardType } from '@/types'

export function NfcCardFace({
  cardType = 'CUSTOMER',
  meterNumber,
  cardIdentifier,
  holderName,
  status,
  neutral = false,
  balance,
}: {
  cardType?: NfcCardType
  meterNumber?: string
  cardIdentifier?: string
  holderName?: string
  status?: string
  neutral?: boolean
  balance?: string
}) {
  const employee = cardType === 'EMPLOYEE'
  const theme = neutral ? 'border-border bg-card text-card-foreground shadow-black/5' : employee
    ? 'border-slate-600 bg-[#18252d] shadow-slate-950/15'
    : 'border-teal-800 bg-[#0d252a] shadow-teal-950/15'
  const glow = neutral ? 'bg-[radial-gradient(ellipse_at_100%_0%,#deeee6_0%,transparent_72%)]' : employee
    ? 'bg-[radial-gradient(ellipse_at_100%_0%,#425865_0%,transparent_70%)]'
    : 'bg-[radial-gradient(ellipse_at_100%_0%,#267a69_0%,transparent_70%)]'

  return (
    <section aria-label={employee ? 'Employee NFC card' : 'Customer NFC card'} className={`relative isolate flex aspect-[1.586/1] w-full max-w-sm flex-col justify-between gap-4 overflow-hidden rounded-[1.4rem] border p-4 shadow-lg sm:p-5 ${neutral ? 'text-card-foreground' : 'text-white'} ${theme}`}>
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 -z-10 ${glow}`} />
      <div aria-hidden="true" className={`pointer-events-none absolute -right-14 -top-16 -z-10 size-56 rounded-full border ring-24 outline outline-offset-12 ${neutral ? 'border-primary/15 ring-primary/5 outline-primary/10' : 'border-white/20 ring-white/5 outline-white/10'}`} />

      <header className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          {employee ? <UserRound aria-hidden="true" className={neutral ? 'size-4 text-muted-foreground' : 'size-4 text-slate-200'} /> : <Gauge aria-hidden="true" className={neutral ? 'size-4 text-muted-foreground' : 'size-4 text-teal-200'} />}
          {employee ? 'Employee NFC' : 'Meter Payment'}
        </p>
        {status ? <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${neutral ? 'border-border bg-card' : 'border-white/20 bg-black/25'}`}>{status}</span> : null}
      </header>

      <div aria-hidden="true" className="flex items-center gap-3">
        <div className="grid h-8 w-11 grid-cols-3 gap-px rounded-lg border border-amber-100/60 bg-amber-900/70 p-1.5 shadow-sm">
          {Array.from({ length: 6 }, (_, index) => (
            <span key={index} className="rounded-[2px] bg-linear-to-br from-amber-50 to-amber-300" />
          ))}
        </div>
        <Nfc className={`size-6 ${neutral ? 'text-muted-foreground' : employee ? 'text-slate-200' : 'text-teal-200'}`} />
      </div>

      <dl className={`grid gap-1.5 border-t pt-3 ${neutral ? 'border-border [&_dt]:text-muted-foreground' : 'border-white/15 [&_dt]:text-white/85'}`}>
        {balance !== undefined ? (
          <div className="mb-2">
            <dt className="text-xs">Available balance</dt>
            <dd className="mt-1 wrap-anywhere text-3xl font-semibold leading-tight tracking-tight tabular-nums">{balance} <span className="text-sm tracking-normal">MMK</span></dd>
          </div>
        ) : null}
        {holderName ? (
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <dt className="text-xs">Cardholder</dt>
            <dd className="min-w-0 wrap-anywhere text-sm font-semibold">{holderName}</dd>
          </div>
        ) : null}
        {meterNumber ? (
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <dt className="text-xs">Meter number</dt>
            <dd className="break-all text-sm font-semibold tabular-nums">{meterNumber}</dd>
          </div>
        ) : null}
        {cardIdentifier ? (
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <dt className="text-xs">NFC card ID</dt>
            <dd className="break-all font-mono text-sm tracking-wide">{cardIdentifier}</dd>
          </div>
        ) : null}
      </dl>
    </section>
  )
}
