import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import {
  CreditCard,
  FileSpreadsheet,
  Gauge,
  LayoutDashboard,
  LogOut,
  Receipt,
  Wallet,
} from 'lucide-react'

import { getToken, getUser, clearSession } from '@/features/auth/session'
import { ThemeToggle } from '@/components/theme-toggle'
import { NotificationBell } from '@/components/notification-bell'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/meters', label: 'Meters', icon: Gauge },
  { to: '/readings', label: 'Readings', icon: FileSpreadsheet },
  { to: '/bills', label: 'Bills', icon: Receipt },
  { to: '/payments', label: 'Payments', icon: CreditCard },
  { to: '/payment-accounts', label: 'Payment accounts', icon: Wallet },
  { to: '/notifications', label: 'Notifications', icon: Receipt },
] as const

function signOut() {
  clearSession()
  window.location.assign('/login')
}

function AppShell() {
  const user = getUser()

  return (
    <div className="flex min-h-svh flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col border-b bg-background p-4 md:w-56 md:border-b-0 md:border-r">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold">Meter Payment</p>
            <p className="text-xs text-muted-foreground">Village system</p>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <ThemeToggle />
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 md:flex-row md:flex-col md:overflow-y-auto">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
                '[&.active]:bg-accent [&.active]:font-medium [&.active]:text-accent-foreground',
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="mt-4 space-y-3 md:mt-0">
          <Separator />
          {user && (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">{user.email}</p>
                <Badge variant="secondary" className="mt-1 text-[10px]">
                  {user.role}
                </Badge>
              </div>
            </div>
          )}
          <Button variant="outline" size="sm" className="w-full" onClick={signOut}>
            <LogOut className="mr-2 h-4 w-4" />
            Sign out
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-x-auto p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout')({
  beforeLoad: () => {
    if (!getToken()) throw redirect({ to: '/login' })
  },
  component: AppShell,
})
