import { useQuery } from '@tanstack/react-query'

import { billsService } from '@/services/bills.service'

/**
 * The bills of one meter, or of every meter when no meter is given.
 *
 * The member endpoint scopes results to the signed-in meter. The office list
 * can also be filtered locally for a specific meter.
 */
export function useBills(meterId?: number, memberPortal = false) {
  const query = useQuery({
    queryKey: ['bills', memberPortal ? 'member' : 'all', { meterId: meterId ?? 'all' }],
    enabled: !memberPortal || meterId !== undefined,
    queryFn: async ({ signal }) => {
      if (!memberPortal) return (await billsService.list({ limit: 100 })).data.data

      const bills = []
      for (let page = 1; ; page += 1) {
        const response = await billsService.listForMember(page, signal)
        bills.push(...response.data.data)
        if (!response.data.meta.hasNextPage) return bills
      }
    },
    staleTime: 30_000,
  })

  const bills = (query.data ?? []).filter(
    (bill) => meterId === undefined || bill.meterId === meterId,
  )

  return { ...query, bills }
}
