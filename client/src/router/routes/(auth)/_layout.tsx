import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { getToken } from '@/features/auth/session'

/** Route group for the signed-out screens; keeps them out of the app shell. */
export const Route = createFileRoute('/(auth)/_layout')({
  beforeLoad: () => {
    if (getToken()) throw redirect({ to: '/dashboard' })
  },
  component: () => (
    <div className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Outlet />
    </div>
  ),
})
