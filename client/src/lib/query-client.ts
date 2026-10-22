import { QueryClient } from '@tanstack/react-query'
import { isClientError } from '@/services/api-error'

/**
 * Shared query policy. Per-query overrides live next to the call site; these
 * are the defaults that keep a village-scale dataset fresh without hammering
 * the API.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Lists change slowly; keep them warm for 30s so navigating between
      // pages does not refetch.
      staleTime: 30_000,
      // Drop unused data after 5 minutes.
      gcTime: 5 * 60_000,
      // Refetch when the tab regains focus: operators often change data in
      // another tab (or via the Excel import) and expect to see it.
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      // Only retry transient failures. A 4xx will fail identically on retry.
      retry: (failureCount, error) =>
        isClientError(error) ? false : failureCount < 2,
    },
    mutations: {
      retry: false,
    },
  },
})
