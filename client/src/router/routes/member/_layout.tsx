import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import { Gauge, House, LogOut, Receipt } from 'lucide-react'

import { getMemberMeter, clearMemberMeter } from '@/features/member/session'
import { NotificationBell } from '@/components/notification-bell'
import { Button } from '@/components/ui/button'
import { OfflineBanner } from '@/components/offline-banner'

const memberLinks = [
  { to: '/member', label: 'Overview', icon: House },
  { to: '/member/bills', label: 'My bills', icon: Receipt },
] as const

function MemberShell() {
  const member = getMemberMeter()

  return (
    <div className="min-h-svh bg-muted/20">
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-5xl items-center gap-3 px-4 md:gap-6 md:px-6">
          <Link to="/member" className="flex w-fit min-w-0 items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Gauge aria-hidden="true" className="size-5" /></span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight">
                Meter Payment
              </p>
              <p className="truncate text-xs text-muted-foreground">
                Meter {member?.meterNumber ?? '—'}
              </p>
            </div>
          </Link>

          <nav aria-label="Member navigation" className="hidden self-stretch gap-5 md:flex">
            {memberLinks.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} activeOptions={{ exact: true }} className="flex items-center gap-2 whitespace-nowrap border-b-2 border-transparent px-1 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 [&.active]:border-primary [&.active]:text-primary">
                <Icon aria-hidden="true" className="size-4" /> {label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1">
            {/* Only this member's notifications reach the inbox. */}
            <NotificationBell
              meterId={member?.id}
              memberToken={member?.accessToken}
              triggerClassName="size-11 rounded-xl border bg-card"
            />
            <Button
              variant="ghost"
              className="h-11 min-w-11 rounded-xl px-2.5 text-muted-foreground"
              aria-label="Switch member"
              title="Switch member"
              onClick={() => {
                clearMemberMeter()
                window.location.assign('/member/login')
              }}
            >
              <LogOut aria-hidden="true" className="size-4" />
              <span className="hidden md:inline">Switch member</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:p-6">
        <OfflineBanner />
        <Outlet />
      </main>

      <nav aria-label="Member navigation" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-16px_#12372f66] backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-sm grid-cols-2 gap-2">
          {memberLinks.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} activeOptions={{ exact: true }} className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 [&.active]:bg-primary/10 [&.active]:font-semibold [&.active]:text-primary">
              <Icon aria-hidden="true" className="size-5" /> {label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  )
}

export const Route = createFileRoute('/member/_layout')({
  beforeLoad: () => {
    // The member session is the guard for the portal.
    if (!getMemberMeter()) throw redirect({ to: '/member/login' })
  },
  component: MemberShell,
})
