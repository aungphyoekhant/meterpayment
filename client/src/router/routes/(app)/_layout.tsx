import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import {
  CreditCard,
  FileSpreadsheet,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  User,
  UserRound,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'

import { getToken, getUser, clearSession } from '@/features/auth/session'
import { useSessionExpiryRedirect } from '@/features/auth/use-session-expiry'
import { ThemeToggle } from '@/components/theme-toggle'
import { NotificationBell } from '@/components/notification-bell'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/meters', label: 'Meters', icon: Gauge, ownerOnly: true },
  { to: '/readings', label: 'Readings', icon: FileSpreadsheet },
  { to: '/bills', label: 'Bills', icon: Receipt, ownerOnly: true },
  { to: '/payments', label: 'Payments', icon: CreditCard },
  { to: '/payment-accounts', label: 'Payment accounts', icon: Wallet },
  { to: '/notifications', label: 'Notifications', icon: Receipt, ownerOnly: true },
  { to: '/member/login', label: 'Member portal', icon: UserRound },
] as const

function signOut() {
  clearSession()
  window.location.assign('/login')
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const user = getUser()
  const isOwner = user?.role === 'OWNER'

  return (
    <nav className="flex flex-col gap-1">
      {NAV.filter((item) => !('ownerOnly' in item && item.ownerOnly) || isOwner).map(
        (item) => (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
              '[&.active]:bg-accent [&.active]:font-medium [&.active]:text-accent-foreground',
            )}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {item.label}
          </Link>
        ),
      )}
    </nav>
  )
}

function UserCard() {
  const user = getUser()

  return (
    <div className="space-y-3">
      <Separator />
      {user ? (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium">{user.email}</p>
            <Badge variant="secondary" className="mt-1 text-[10px]">
              {user.role}
            </Badge>
          </div>
          <Button size="sm" variant="ghost" asChild>
            <Link to="/profile" aria-label="Profile">
              <User className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      ) : null}
      <Button variant="outline" size="sm" className="w-full" onClick={signOut}>
        <LogOut className="mr-2 h-4 w-4" />
        Sign out
      </Button>
    </div>
  )
}

function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)

  useSessionExpiryRedirect()

  return (
    <div className="min-h-svh md:pl-56">
      {/* Mobile bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 px-4 py-3 md:hidden">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <SheetHeader className="border-b p-4">
              <SheetTitle>Meter Payment</SheetTitle>
            </SheetHeader>
            <div className="flex h-full flex-col justify-between p-4">
              <NavLinks onNavigate={() => setMenuOpen(false)} />
              <UserCard />
            </div>
          </SheetContent>
        </Sheet>
        <p className="text-sm font-semibold">Meter Payment</p>
        <div className="flex items-center gap-1">
          <NotificationBell />
          <ThemeToggle />
        </div>
      </header>

      {/* Desktop sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-40 md:flex md:w-56 md:flex-col md:border-r md:bg-background md:p-4">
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

        <NavLinks />

        <div className="mt-auto">
          <UserCard />
        </div>
      </aside>

      <main className="overflow-x-auto p-4 md:p-6">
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
