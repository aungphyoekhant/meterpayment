import { useQuery } from '@tanstack/react-query'

import { appService } from '@/services/app.service'

/**
 * Shows the backend banner (GET /) and doubles as a health indicator: if the
 * call fails the API is not reachable.
 */
export function ServiceBanner() {
  const { data, isError } = useQuery({
    queryKey: ['app', 'banner'],
    queryFn: appService.banner,
    staleTime: 5 * 60_000,
  })

  if (isError) {
    return <p className="text-xs text-destructive">Backend unreachable</p>
  }

  if (!data) return null

  return (
    <p className="truncate text-xs text-muted-foreground" title={data.data}>
      {data.data}
    </p>
  )
}
