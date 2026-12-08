import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'

import { paymentAccountsService } from '@/services/payment-accounts.service'
import { Button } from '@/components/ui/button'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { PaymentAccountDetailDialog } from './payment-account-detail-dialog'
import type { PaymentAccount } from '@/types'
import { fileUrl } from '@/lib/files'

export function PaymentAccountsList() {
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
      key: 'qrImageKey',
      header: 'QR image',
      cell: (account) => {
        const src = fileUrl(account.qrImageKey)
        return src ? (
          <img
            src={src}
            alt={`${account.paymentMethod} QR code`}
            className="h-10 w-10 rounded-md object-contain shadow-sm"
          />
        ) : (
          '—'
        )
      },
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
          <Button size="sm" variant="outline" asChild>
            <Link to="/payment-accounts/$id/edit" params={{ id: String(account.id) }}>
            Edit
            </Link>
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
          <Button asChild><Link to="/payment-accounts/new">Create payment account</Link></Button>
        }
        empty={
          <EmptyState
            title="No payment accounts"
            description="Register an account so members know where to pay."
            action={
              <Button asChild><Link to="/payment-accounts/new">
                Create payment account
              </Link></Button>
            }
          />
        }
      />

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
