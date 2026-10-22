import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { readingsService } from '@/services/readings.service'
import { ApiError } from '@/services/api-error'
import { Button } from '@/components/ui/button'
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
import { EmptyState } from '@/components/empty-state'
import { CreateReadingDialog } from './reading-form'
import { ReadingDetailDialog } from './reading-detail-dialog'

export function ReadingsList() {
  const [meterId, setMeterId] = useState('')
  const [viewingId, setViewingId] = useState<number | null>(null)

  const queryClient = useQueryClient()

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['readings', 'all', { meterId }],
    queryFn: () => readingsService.list({ meterId: meterId || undefined }),
    staleTime: 30_000,
  })

  const remove = useMutation({
    mutationFn: (id: number) => readingsService.remove(id),
    onSuccess: () => {
      toast.success('Reading deleted')
      void queryClient.invalidateQueries({ queryKey: ['readings'] })
    },
    onError: (error) => toast.error(ApiError.from(error)),
  })

  const readings = data?.data.data ?? []
  const meta = data?.data.meta

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Input placeholder="Filter by meter id…" value={meterId} onChange={(e) => setMeterId(e.target.value)} className="max-w-xs" />
        <CreateReadingDialog />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm text-destructive">Failed to load readings: {String(error)}</p>
      ) : readings.length === 0 ? (
        <EmptyState title="No readings" description="Add a reading to start billing." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reading</TableHead>
              <TableHead>Meter</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {readings.map((reading) => (
              <TableRow key={reading.id}>
                <TableCell className="font-medium">{reading.reading}</TableCell>
                <TableCell>#{reading.meterId}</TableCell>
                <TableCell>{new Date(reading.readingDate).toLocaleDateString()}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setViewingId(reading.id)}>
                      View
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => remove.mutate(reading.id)}>
                      Delete
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <p className="text-sm text-muted-foreground">
        {meta ? `${meta.total} reading(s) · page ${meta.page} of ${meta.totalPages}` : ''}
      </p>

      <ReadingDetailDialog
        id={viewingId}
        open={viewingId != null}
        onOpenChange={(open) => { if (!open) setViewingId(null) }}
      />
    </div>
  )
}
