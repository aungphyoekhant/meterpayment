import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import {
  CreditCard,
  FileSpreadsheet,
  Gauge,
  Nfc,
  LayoutDashboard,
  LogOut,
  Menu,
  UserCheck,
  Receipt,
  User,
  UserRound,
  Users,
  BookOpen,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'

import { getToken, getUser, clearSession } from '@/features/auth/session'
import { useSessionExpiryRedirect } from '@/features/auth/use-session-expiry'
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
import { OfflineBanner } from '@/components/offline-banner'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/meters', label: 'Meters', icon: Gauge, ownerOnly: true },
  { to: '/readings', label: 'Readings', icon: FileSpreadsheet },
  { to: '/bills', label: 'Bills', icon: Receipt, ownerOnly: true },
  { to: '/payments', label: 'Payments', icon: CreditCard },
  { to: '/nfc', label: 'NFC cards', icon: Nfc, ownerOnly: true },
  { to: '/nfc/wallet-topups', label: 'Card wallet top-ups', icon: Wallet, ownerOnly: true, nested: true },
  { to: '/nfc/payments', label: 'NFC payment', icon: CreditCard, ownerOnly: true, nested: true },
  { to: '/users', label: 'Users', icon: Users, ownerOnly: true },
  { to: '/attendance', label: 'Attendance', icon: UserCheck, ownerOnly: true },
  { to: '/employee/attendance', label: 'My attendance', icon: UserCheck, employeeOnly: true },
  { to: '/employee/courses', label: 'My courses', icon: BookOpen, employeeOnly: true },
  { to: '/courses', label: 'Courses', icon: BookOpen, ownerOnly: true },
  { to: '/payment-accounts', label: 'Payment accounts', icon: Wallet, ownerOnly: true },
  { to: '/wallet', label: 'My card wallet', icon: Wallet },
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
    <nav aria-label="Workspace navigation" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
      {NAV.filter((item) => (!('ownerOnly' in item && item.ownerOnly) || isOwner) && (!('employeeOnly' in item && item.employeeOnly) || user?.role === 'EMPLOYEE')).map(
        (item) => (
          <Link
            key={item.to}
            to={item.to}
            activeOptions={item.to === '/nfc' ? { exact: true } : undefined}
            onClick={onNavigate}
            className={cn(
              'flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:-outline-offset-2',
              '[&.active]:bg-sidebar-accent [&.active]:font-semibold [&.active]:text-sidebar-accent-foreground',
              'nested' in item && 'ml-5 min-h-9 rounded-l-none border-l pl-2 text-xs',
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
            <p className="truncate text-xs font-medium text-slate-900">{user.email}</p>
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
    <div className="min-h-svh bg-background md:pl-52">
      {/* Mobile bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background px-4 py-3 md:hidden">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
             <SheetHeader className="p-4">
              <SheetTitle>Meter Payment</SheetTitle>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 pb-4">
              <NavLinks onNavigate={() => setMenuOpen(false)} />
              <UserCard />
            </div>
          </SheetContent>
        </Sheet>
        <p className="text-sm font-semibold text-slate-900">Meter Payment</p>
        <div className="flex items-center gap-1">
          <NotificationBell />
        </div>
      </header>

      {/* Desktop sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-40 md:flex md:w-52 md:flex-col md:border-r md:bg-sidebar md:p-3">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><Gauge aria-hidden="true" className="size-4" /></span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Meter Payment</p>
              <p className="text-xs text-slate-600">Workspace</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell />
          </div>
        </div>

        <NavLinks />

        <div className="mt-auto">
          <UserCard />
        </div>
      </aside>

      <main className="overflow-x-auto px-4 py-5 md:px-8 md:py-8">
        <div className="mx-auto max-w-[1600px]">
          <OfflineBanner />
          <Outlet />
        </div>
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
