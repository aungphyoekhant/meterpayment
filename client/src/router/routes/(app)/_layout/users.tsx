import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { getUser } from '@/features/auth/session'

export const Route = createFileRoute('/(app)/_layout/users')({
  beforeLoad: () => { if (getUser()?.role !== 'OWNER') throw redirect({ to: '/dashboard' }) },
  component: () => <Outlet />,
})
