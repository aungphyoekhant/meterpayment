import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { paymentAccountsService } from '@/services/payment-accounts.service'
import { Button } from '@/components/ui/button'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { PaymentAccountCreateDialog } from './payment-account-form'
import { PaymentAccountEditDialog } from './payment-account-edit-dialog'
import { PaymentAccountDetailDialog } from './payment-account-detail-dialog'
import type { PaymentAccount } from '@/types'

export function PaymentAccountsList() {
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<PaymentAccount | null>(null)
  const [viewingId, setViewingId] = useState<number | null>(null)

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['payment-accounts', 'list'],
    queryFn: () => paymentAccountsService.list(),
    staleTime: 30_000,
  })

  const accounts = data?.data ?? []

  const columns: DataTableColumn<PaymentAccount>[] = [
    {
      key: 'id',
      header: 'Account',
      searchText: (account) => String(account.id),
      sortValue: (account) => account.id,
      cell: (account) => <span className="font-medium">#{account.id}</span>,
    },
    {
      key: 'paymentMethod',
      header: 'Channel',
      searchText: (account) => account.paymentMethod,
      sortValue: (account) => account.paymentMethod,
      cell: (account) => account.paymentMethod,
    },
    {
      key: 'accountName',
      header: 'Holder',
      searchText: (account) => account.accountName,
      sortValue: (account) => account.accountName,
      cell: (account) => account.accountName,
    },
    {
      key: 'accountNumber',
      header: 'Number',
      searchText: (account) => account.accountNumber,
      cell: (account) => account.accountNumber,
    },
    {
      key: 'isActive',
      header: 'Status',
      sortValue: (account) => (account.isActive ? 1 : 0),
      cell: (account) => (
        <StatusBadge
          status={account.isActive ? 'ACTIVE' : 'INACTIVE'}
          label={account.isActive ? 'Active' : 'Inactive'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (account) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setViewingId(account.id)}>
            View
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditing(account)}>
            Edit
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        rows={accounts}
        rowKey={(account) => account.id}
        isLoading={isLoading}
        error={isError ? error : undefined}
        onRetry={() => void refetch()}
        searchPlaceholder="Search by holder, number or channel…"
        toolbar={
          <Button onClick={() => setCreateOpen(true)}>Create payment account</Button>
        }
        empty={
          <EmptyState
            title="No payment accounts"
            description="Register an account so members know where to pay."
            action={
              <Button onClick={() => setCreateOpen(true)}>
                Create payment account
              </Button>
            }
          />
        }
      />

      <PaymentAccountCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
      />

      {editing ? (
        <PaymentAccountEditDialog
          account={editing}
          open={!!editing}
          onOpenChange={(open) => {
            if (!open) setEditing(null)
          }}
        />
      ) : null}

      <PaymentAccountDetailDialog
        id={viewingId}
        open={viewingId != null}
        onOpenChange={(open) => {
          if (!open) setViewingId(null)
        }}
      />
    </div>
  )
}
