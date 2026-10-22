import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import { LogOut, UserRound } from 'lucide-react'

import { getMemberMeter, clearMemberMeter } from '@/features/member/session'
import { useSessionExpiryRedirect } from '@/features/auth/use-session-expiry'
import { NotificationBell } from '@/components/notification-bell'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

function MemberShell() {
  const member = getMemberMeter()

  useSessionExpiryRedirect()

  return (
    <div className="min-h-svh bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <UserRound className="h-5 w-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {member?.memberName ?? 'Member'}
              </p>
              <p className="text-xs text-muted-foreground">
                Meter {member?.meterNumber ?? '—'}
              </p>
            </div>
            {member?.status ? (
              <Badge variant="secondary" className="hidden sm:inline-flex">
                {member.status}
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link to="/member/bills">My bills</Link>
            </Button>
            {/* Only this member's notifications reach the inbox. */}
            <NotificationBell
              meterId={member?.id}
              meterNumber={member?.meterNumber}
              phone={member?.phone ?? undefined}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                clearMemberMeter()
                window.location.assign('/member/login')
              }}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Switch member
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
        <Outlet />
      </main>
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
