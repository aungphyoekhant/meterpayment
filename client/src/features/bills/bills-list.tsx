import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { billsService } from '@/services/bills.service'
import { Button } from '@/components/ui/button'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { BillCreateDialog } from './bill-form'
import { BillDetailDialog } from './bill-detail-dialog'
import type { BillListItem } from '@/types'

export function BillsList() {
  const [createOpen, setCreateOpen] = useState(false)
  const [viewingId, setViewingId] = useState<number | null>(null)

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['bills', 'all'],
    queryFn: () => billsService.list({ limit: 100 }),
    staleTime: 30_000,
  })

  const bills = data?.data.data ?? []

  const columns: DataTableColumn<BillListItem>[] = [
    {
      key: 'id',
      header: 'Bill',
      searchText: (bill) => String(bill.id),
      sortValue: (bill) => bill.id,
      cell: (bill) => <span className="font-medium">#{bill.id}</span>,
    },
    {
      key: 'meter',
      header: 'Meter',
      searchText: (bill) =>
        `${bill.meter?.meterNumber ?? ''} ${bill.meter?.memberName ?? ''}`,
      cell: (bill) =>
        bill.meter ? (
          <span>
            {bill.meter.meterNumber}
            <span className="block text-xs text-muted-foreground">
              {bill.meter.memberName}
            </span>
          </span>
        ) : (
          `#${bill.meterId}`
        ),
    },
    {
      key: 'readingId',
      header: 'Reading',
      sortValue: (bill) => bill.readingId,
      cell: (bill) => `#${bill.readingId}`,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      searchText: (bill) => bill.amount,
      sortValue: (bill) => Number(bill.amount),
      cell: (bill) => bill.amount,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (bill) => bill.status,
      cell: (bill) => <StatusBadge status={bill.status} />,
    },
    {
      key: 'dueDate',
      header: 'Due',
      sortValue: (bill) => new Date(bill.dueDate).getTime(),
      cell: (bill) => new Date(bill.dueDate).toLocaleDateString(),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (bill) => (
        <Button size="sm" variant="ghost" onClick={() => setViewingId(bill.id)}>
          View
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        rows={bills}
        rowKey={(bill) => bill.id}
        isLoading={isLoading}
        error={isError ? error : undefined}
        onRetry={() => void refetch()}
        searchPlaceholder="Search by bill number, meter or member…"
        hasMoreOnServer={(data?.data.meta.total ?? 0) > bills.length}
        toolbar={
          <Button onClick={() => setCreateOpen(true)}>Create bill</Button>
        }
        empty={
          <EmptyState
            title="No bills yet"
            description="Create a bill from a reading to charge the meter holder."
            action={
              <Button onClick={() => setCreateOpen(true)}>Create bill</Button>
            }
          />
        }
      />

      <BillCreateDialog open={createOpen} onOpenChange={setCreateOpen} />

      <BillDetailDialog
        id={viewingId}
        open={viewingId != null}
        onOpenChange={(open) => {
          if (!open) setViewingId(null)
        }}
      />
    </div>
  )
}
