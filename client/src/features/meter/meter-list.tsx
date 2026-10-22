import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { metersService } from '@/services/meters.service'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export function MeterList() {
  const [search, setSearch] = useState('')

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['meters', 'all', { search }],
    queryFn: () =>
      // paginate() only applies `search` when `searchField` is present too.
      metersService.list({ search, searchField: 'memberName', limit: 50 }),
    // The list is cached server-side; keep a short window so edits show up.
    staleTime: 30_000,
  })

  return (
    <div className="space-y-4">
      <Input
        placeholder="Search by member name…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="max-w-sm"
      />

      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      )}

      {isError && (
        <p className="text-sm text-destructive">
          Failed to load meters: {String(error)}
        </p>
      )}

      {data && (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Meter no.</TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Address</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.data.map((meter) => (
                <TableRow key={meter.id}>
                  <TableCell className="font-medium">
                    {meter.meterNumber}
                  </TableCell>
                  <TableCell>{meter.memberName}</TableCell>
                  <TableCell>{meter.phone ?? '—'}</TableCell>
                  <TableCell>{meter.address ?? '—'}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        meter.status === 'ACTIVE' ? 'default' : 'secondary'
                      }
                    >
                      {meter.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {data.data.data.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-24 text-center text-muted-foreground"
                  >
                    No meters found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          <p className="text-sm text-muted-foreground">
            {data.data.meta.total} meter(s) · page {data.data.meta.page} of{' '}
            {data.data.meta.totalPages}
            {data.data.source && ` · from ${data.data.source}`}
          </p>
        </>
      )}
    </div>
  )
}
