import { createFileRoute, redirect } from '@tanstack/react-router'
import { getToken } from '@/features/auth/session'

/** Unauthenticated visitors go to /login; everyone else lands on the dashboard. */
export const head = () => ({
  meta: [{ title: 'Meter Payment' }],
})

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: getToken() ? '/dashboard' : '/login' })
  },
  component: () => null,
  head: () => ({ meta: [{ title: 'Meter Payment' }] }),
})
