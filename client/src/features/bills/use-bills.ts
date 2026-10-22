import { useQuery } from '@tanstack/react-query'

import { billsService } from '@/services/bills.service'

/**
 * The bills of one meter, or of every meter when no meter is given.
 *
 * The backend list endpoint is owner-only and cannot be filtered by meter
 * (`search` needs a `searchField` on a string column, and Bill has none), so
 * the meter is filtered out of the list here.
 */
export function useBills(meterId?: number) {
  const query = useQuery({
    queryKey: ['bills', 'all', { meterId: meterId ?? 'all' }],
    queryFn: () => billsService.list({ limit: 100 }),
    staleTime: 30_000,
  })

  const bills = (query.data?.data.data ?? []).filter(
    (bill) => meterId === undefined || bill.meterId === meterId,
  )

  return { ...query, bills }
}
