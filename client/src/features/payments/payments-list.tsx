import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { paymentsService } from '@/services/payments.service'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { Button } from '@/components/ui/button'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { PaymentCreateDialog } from './payment-form'
import { PaymentDetailDialog } from './payment-detail-dialog'
import type { Payment } from '@/types'

export function PaymentsList() {
  const [createOpen, setCreateOpen] = useState(false)
  const [viewingId, setViewingId] = useState<number | null>(null)

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['payments', 'list'],
    queryFn: () => paymentsService.list({ limit: 100 }),
    staleTime: 30_000,
  })

  const approve = useApiMutation({
    mutationFn: (id: number) => paymentsService.approve(id),
    successMessage: 'Payment approved',
    invalidate: [['payments'], ['bills']],
  })

  const payments = data?.data.data ?? []

  const columns: DataTableColumn<Payment>[] = [
    {
      key: 'billId',
      header: 'Bill',
      searchText: (payment) => String(payment.billId),
      sortValue: (payment) => payment.billId,
      cell: (payment) => <span className="font-medium">#{payment.billId}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      searchText: (payment) => payment.amount,
      sortValue: (payment) => Number(payment.amount),
      cell: (payment) => payment.amount,
    },
    {
      key: 'paymentMethod',
      header: 'Method',
      sortValue: (payment) => payment.paymentMethod,
      cell: (payment) => payment.paymentMethod,
    },
    {
      key: 'receiptNumber',
      header: 'Receipt',
      searchText: (payment) => payment.receiptNumber,
      cell: (payment) => payment.receiptNumber,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (payment) => payment.status,
      cell: (payment) => <StatusBadge status={payment.status} />,
    },
    {
      key: 'paidAt',
      header: 'Paid at',
      sortValue: (payment) =>
        payment.paidAt ? new Date(payment.paidAt).getTime() : 0,
      cell: (payment) =>
        payment.paidAt ? new Date(payment.paidAt).toLocaleDateString() : '—',
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (payment) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setViewingId(payment.id)}>
            View
          </Button>
          {payment.status === 'PENDING' ? (
            <Button
              size="sm"
              onClick={() => approve.mutate(payment.id)}
              disabled={approve.isPending}
            >
              Approve
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        rows={payments}
        rowKey={(payment) => payment.id}
        isLoading={isLoading}
        error={isError ? error : undefined}
        onRetry={() => void refetch()}
        searchPlaceholder="Search by bill id or receipt number…"
        hasMoreOnServer={(data?.data.meta.total ?? 0) > payments.length}
        toolbar={
          <Button onClick={() => setCreateOpen(true)}>Create payment</Button>
        }
        empty={
          <EmptyState
            title="No payments yet"
            description="Record a payment against a bill to mark it as paid."
            action={
              <Button onClick={() => setCreateOpen(true)}>Create payment</Button>
            }
          />
        }
      />

      <PaymentCreateDialog open={createOpen} onOpenChange={setCreateOpen} />

      <PaymentDetailDialog
        id={viewingId}
        open={viewingId != null}
        onOpenChange={(open) => {
          if (!open) setViewingId(null)
        }}
      />
    </div>
  )
}
