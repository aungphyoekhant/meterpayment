import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, CreditCard, Gauge, ScanLine, Wallet, type LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const tasks = {
  readings: { to: '/readings', title: 'Meter readings', description: 'Find a meter reading and review its recorded usage.', action: 'Open readings', icon: Gauge },
  record: { to: '/readings/new', title: 'Record a reading', description: 'Add a meter reading so the next bill reflects the latest usage.', action: 'New reading', icon: Gauge },
  payments: { to: '/payments', title: 'Review payments', description: 'Check submitted receipts and track payment status.', action: 'Open payments', icon: CreditCard },
  attendance: { to: '/attendance', title: 'Attendance', description: 'Record a check-in or check-out and review attendance sessions.', action: 'Open attendance', icon: ScanLine },
  topUps: { to: '/nfc/wallet-topups', title: 'Wallet top-ups', description: 'Review receipts and approve funds for NFC card wallets.', action: 'Review top-ups', icon: Wallet },
  myAttendance: { to: '/employee/attendance', title: 'My attendance', description: 'Check your recorded check-ins and check-outs.', action: 'View attendance', icon: ScanLine },
  courses: { to: '/employee/courses', title: 'My courses', description: 'Find courses and review your enrollments.', action: 'Open courses', icon: BookOpen },
  wallet: { to: '/wallet', title: 'My card wallet', description: 'View your NFC balance and request a wallet top-up.', action: 'Open wallet', icon: Wallet },
} as const satisfies Record<string, { to: string; title: string; description: string; action: string; icon: LucideIcon }>

const themes = [
  'bg-[#edf5ed] text-[#2b6a50]',
  'bg-[#edf3f4] text-[#2d626e]',
  'bg-[#f8f1e4] text-[#856227]',
  'bg-[#e8f4f1] text-[#216c5d]',
]

export function WorkspaceCarousel({ items }: { items: readonly (keyof typeof tasks)[] }) {
  const [index, setIndex] = useState(0)
  const active = index % items.length
  const task = tasks[items[active]]
  const Icon = task.icon

  function step(direction: number) {
    setIndex((current) => (current + direction + items.length) % items.length)
  }

  return (
    <section aria-label="Workspace shortcuts" aria-roledescription="carousel" className="overflow-hidden rounded-3xl border bg-card">
      <div className="grid sm:grid-cols-[minmax(0,1fr)_12rem] lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="flex min-w-0 flex-col items-start justify-center gap-4 p-5 sm:min-h-56 sm:p-8" aria-live="polite">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{task.title}</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{task.description}</p>
          </div>
          <Button asChild className="h-11 px-4">
            <Link to={task.to}>{task.action} <ArrowUpRight aria-hidden="true" /></Link>
          </Button>
        </div>
        <div aria-hidden="true" className={cn('relative hidden place-items-center overflow-hidden sm:grid', themes[active])}>
          <div className="absolute size-44 rounded-full border border-current opacity-15" />
          <div className="absolute size-36 rounded-full border border-current opacity-25" />
          <div className="grid size-24 rotate-[-8deg] place-items-center rounded-3xl bg-white/80 shadow-sm">
            <Icon className="size-11" strokeWidth={1.5} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t p-3 sm:px-5">
        <div role="group" aria-label="Choose a shortcut" className="flex flex-wrap gap-1">
          {items.map((item, position) => (
            <Button
              key={item}
              type="button"
              variant="ghost"
              aria-pressed={position === active}
              className={cn('min-h-10 px-3', position === active && 'bg-primary/10 font-semibold text-primary hover:bg-primary/15')}
              onClick={() => setIndex(position)}
            >
              {tasks[item].title}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <Button type="button" size="icon" variant="outline" className="size-10" aria-label="Previous shortcut" onClick={() => step(-1)}><ArrowLeft aria-hidden="true" /></Button>
          <Button type="button" size="icon" variant="outline" className="size-10" aria-label="Next shortcut" onClick={() => step(1)}><ArrowRight aria-hidden="true" /></Button>
        </div>
      </div>
    </section>
  )
}
