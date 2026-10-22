import { useQuery } from '@tanstack/react-query'

import { billsService } from '@/services/bills.service'
import { getMemberMeter } from './session'

/**
 * The bills of the member in the current session.
 *
 * The backend list endpoint is owner-only and cannot be filtered by meter
 * (`search` needs a `searchField` on a string column, and Bill has none), so
 * the member's bills are picked out of the list here.
 */
export function useMemberBills() {
  const meter = getMemberMeter()

  const query = useQuery({
    queryKey: ['bills', 'all'],
    queryFn: () => billsService.list({ limit: 100 }),
    staleTime: 30_000,
  })

  const bills = (query.data?.data.data ?? []).filter(
    (bill) => bill.meterId === meter?.id,
  )

  return { ...query, bills }
}
