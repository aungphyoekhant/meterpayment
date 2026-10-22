import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

function Pending() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  )
}

export const router = createRouter({
  routeTree,
  scrollRestoration: true,
  defaultPreload: 'intent',
  defaultPendingComponent: Pending,
  defaultNotFoundComponent: () => <p className="p-6">Page not found.</p>,
})

/**
 * Registering the router type is what makes `Link to="..."` and
 * `navigate({ to })` check paths against the real route tree.
 */
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
