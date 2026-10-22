import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { readingsService } from '@/services/readings.service'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { Button } from '@/components/ui/button'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { CreateReadingDialog } from './reading-form'
import { ReadingDetailDialog } from './reading-detail-dialog'
import type { MeterReading } from '@/types'

export function ReadingsList() {
  const [createOpen, setCreateOpen] = useState(false)
  const [viewingId, setViewingId] = useState<number | null>(null)

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['readings', 'all'],
    queryFn: () => readingsService.list({ limit: 100 }),
    staleTime: 30_000,
  })

  const remove = useApiMutation({
    mutationFn: (id: number) => readingsService.remove(id),
    successMessage: 'Reading deleted',
    invalidate: [['readings']],
  })

  const readings = data?.data.data ?? []

  const columns: DataTableColumn<MeterReading>[] = [
    {
      key: 'reading',
      header: 'Reading',
      searchText: (reading) => reading.reading,
      sortValue: (reading) => Number(reading.reading),
      cell: (reading) => <span className="font-medium">{reading.reading}</span>,
    },
    {
      key: 'meterId',
      header: 'Meter',
      searchText: (reading) => String(reading.meterId),
      sortValue: (reading) => reading.meterId,
      cell: (reading) => `#${reading.meterId}`,
    },
    {
      key: 'readingDate',
      header: 'Date',
      sortValue: (reading) => new Date(reading.readingDate).getTime(),
      cell: (reading) => new Date(reading.readingDate).toLocaleDateString(),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (reading) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setViewingId(reading.id)}>
            View
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => remove.mutate(reading.id)}
            disabled={remove.isPending}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        rows={readings}
        rowKey={(reading) => reading.id}
        isLoading={isLoading}
        error={isError ? error : undefined}
        onRetry={() => void refetch()}
        searchPlaceholder="Search by reading value or meter id…"
        hasMoreOnServer={(data?.data.meta.total ?? 0) > readings.length}
        toolbar={
          <Button onClick={() => setCreateOpen(true)}>Create reading</Button>
        }
        empty={
          <EmptyState
            title="No readings yet"
            description="Record a reading to calculate what each meter owes."
            action={
              <Button onClick={() => setCreateOpen(true)}>Create reading</Button>
            }
          />
        }
      />

      <CreateReadingDialog open={createOpen} onOpenChange={setCreateOpen} />

      <ReadingDetailDialog
        id={viewingId}
        open={viewingId != null}
        onOpenChange={(open) => {
          if (!open) setViewingId(null)
        }}
      />
    </div>
  )
}
