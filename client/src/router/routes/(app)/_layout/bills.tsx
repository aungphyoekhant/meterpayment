import { createFileRoute, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/(app)/_layout/bills')({
  component: () => <Outlet />,
  head: () => ({ meta: [{ title: 'Bills · Meter Payment' }] }),
})
