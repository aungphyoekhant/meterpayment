import { createFileRoute, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/(app)/_layout/readings')({
  component: () => <Outlet />,
  head: () => ({ meta: [{ title: 'Readings · Meter Payment' }] }),
})
