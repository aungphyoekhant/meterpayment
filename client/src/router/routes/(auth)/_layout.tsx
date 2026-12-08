import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { getToken } from '@/features/auth/session'

/** Route group for the signed-out screens; keeps them out of the app shell. */
export const Route = createFileRoute('/(auth)/_layout')({
  beforeLoad: () => {
    if (getToken()) throw redirect({ to: '/dashboard' })
  },
  component: () => (
    <div className="relative z-10 flex min-h-svh items-center justify-center bg-transparent p-4">
      <Outlet />
    </div>
  ),
})
