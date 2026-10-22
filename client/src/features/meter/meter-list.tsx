import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { metersService } from '@/services/meters.service'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { Button } from '@/components/ui/button'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { MeterCreateDialog } from './meter-form'
import { EditMeterDialog } from './meter-edit-dialog'
import { MeterImportExport } from './meter-import-export'
import type { Meter } from '@/types'

export function MeterList() {
  const [createOpen, setCreateOpen] = useState(false)
  const [editingMeter, setEditingMeter] = useState<Meter | null>(null)
  const [deletingMeter, setDeletingMeter] = useState<Meter | null>(null)

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['meters', 'all'],
    queryFn: () => metersService.list({ limit: 100 }),
    staleTime: 30_000,
  })

  const remove = useApiMutation({
    mutationFn: (id: number) => metersService.remove(id),
    successMessage: 'Meter deleted',
    invalidate: [['meters']],
    onSuccess: () => setDeletingMeter(null),
  })

  const meters = data?.data.data ?? []

  const columns: DataTableColumn<Meter>[] = [
    {
      key: 'meterNumber',
      header: 'Meter no.',
      searchText: (meter) => meter.meterNumber,
      sortValue: (meter) => meter.meterNumber,
      cell: (meter) => <span className="font-medium">{meter.meterNumber}</span>,
    },
    {
      key: 'memberName',
      header: 'Member',
      searchText: (meter) => meter.memberName,
      sortValue: (meter) => meter.memberName,
      cell: (meter) => meter.memberName,
    },
    {
      key: 'phone',
      header: 'Phone',
      searchText: (meter) => meter.phone ?? '',
      sortValue: (meter) => meter.phone ?? '',
      cell: (meter) => meter.phone ?? '—',
    },
    {
      key: 'address',
      header: 'Address',
      searchText: (meter) => meter.address ?? '',
      cell: (meter) => meter.address ?? '—',
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (meter) => meter.status,
      cell: (meter) => <StatusBadge status={meter.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (meter) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" asChild>
            <Link to="/meters/$id" params={{ id: String(meter.id) }}>
              View
            </Link>
          </Button>
          <Button size="sm" variant="ghost" asChild>
            <Link to="/meters/$id/bills" params={{ id: String(meter.id) }}>
              Bills
            </Link>
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditingMeter(meter)}>
            Edit
          </Button>
          <Button size="sm" variant="destructive" onClick={() => setDeletingMeter(meter)}>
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
        rows={meters}
        rowKey={(meter) => meter.id}
        isLoading={isLoading}
        error={isError ? error : undefined}
        onRetry={() => void refetch()}
        searchPlaceholder="Search by meter number, member or phone…"
        hasMoreOnServer={(data?.data.meta.total ?? 0) > meters.length}
        toolbar={
          <>
            <MeterImportExport />
            <Button onClick={() => setCreateOpen(true)}>Create meter</Button>
          </>
        }
        empty={
          <EmptyState
            title="No meters yet"
            description="Create a meter or import a spreadsheet to start recording readings."
            action={
              <Button onClick={() => setCreateOpen(true)}>Create meter</Button>
            }
          />
        }
      />

      <MeterCreateDialog open={createOpen} onOpenChange={setCreateOpen} />

      {editingMeter ? (
        <EditMeterDialog
          meter={editingMeter}
          open={!!editingMeter}
          onOpenChange={(open) => {
            if (!open) setEditingMeter(null)
          }}
        />
      ) : null}

      <ConfirmDialog
        open={!!deletingMeter}
        onOpenChange={(open) => {
          if (!open) setDeletingMeter(null)
        }}
        onConfirm={() => deletingMeter && remove.mutate(deletingMeter.id)}
        pending={remove.isPending}
        title="Delete meter"
        description={`Delete meter ${deletingMeter?.meterNumber ?? ''}? This cannot be undone.`}
        confirmLabel="Delete"
      />
    </div>
  )
}
