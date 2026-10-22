import { createFileRoute, Outlet } from '@tanstack/react-router'

/**
 * Layout for everything under one meter. The detail page and the bill list
 * are children of it, so /meters/:id and /meters/:id/bills share the route.
 */
export const Route = createFileRoute('/(app)/_layout/meters/$id')({
  component: () => <Outlet />,
  head: () => ({ meta: [{ title: 'Meter · Meter Payment' }] }),
})
