import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'

import { errorMessage } from '@/services/api-error'

interface UseApiMutationOptions<TVars, TData> {
  mutationFn: (vars: TVars) => Promise<TData>
  /** Shown as a success toast. */
  successMessage?: string
  /** Query keys invalidated after a successful mutation. */
  invalidate?: QueryKey[]
  onSuccess?: (data: TData, vars: TVars) => void
  onError?: (error: unknown, vars: TVars) => void
}

/**
 * Wraps a mutation with the behaviour every write in this app needs: a
 * success toast, cache invalidation and an error toast. Forms that also want
 * the error inline can read `mutation.error` and render it themselves.
 */
export function useApiMutation<TVars, TData>({
  mutationFn,
  successMessage,
  invalidate = [],
  onSuccess,
  onError,
}: UseApiMutationOptions<TVars, TData>) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,
    onSuccess: (data, vars) => {
      if (successMessage) toast.success(successMessage)
      for (const key of invalidate) {
        void queryClient.invalidateQueries({ queryKey: key })
      }
      onSuccess?.(data, vars)
    },
    onError: (error, vars) => {
      toast.error(errorMessage(error))
      onError?.(error, vars)
    },
  })
}
