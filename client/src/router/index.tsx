import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

export const router = createRouter({
  routeTree,
  scrollRestoration: true,
  defaultPreload: 'intent',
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
