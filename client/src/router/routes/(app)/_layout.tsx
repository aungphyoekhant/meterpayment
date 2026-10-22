import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import { getToken, getUser, clearSession } from '@/features/auth/session'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'

const NAV = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/meters', label: 'Meters' },
  { to: '/payments', label: 'Payments' },
] as const

function signOut() {
  clearSession()
  window.location.assign('/login')
}

function AppShell() {
  const user = getUser()

  return (
    <div className="flex min-h-svh">
      <aside className="flex w-56 shrink-0 flex-col border-r bg-background p-4">
        <div className="mb-6">
          <p className="text-sm font-semibold">Meter Payment</p>
          <p className="text-xs text-muted-foreground">Village system</p>
        </div>

        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground [&.active]:bg-accent [&.active]:font-medium [&.active]:text-accent-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto space-y-3">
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
            Sign out
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-x-auto p-6">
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
