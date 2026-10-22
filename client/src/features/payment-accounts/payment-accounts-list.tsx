import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { paymentAccountsService } from '@/services/payment-accounts.service'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import { PaymentAccountCreateDialog } from './payment-account-form'
import { PaymentAccountEditDialog } from './payment-account-edit-dialog'
import { PaymentAccountDetailDialog } from './payment-account-detail-dialog'
import type { PaymentAccount } from '@/types'

export function PaymentAccountsList() {
  const [editing, setEditing] = useState<PaymentAccount | null>(null)
  const [viewingId, setViewingId] = useState<number | null>(null)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['payment-accounts', 'list'],
    queryFn: () => paymentAccountsService.list(),
    staleTime: 30_000,
  })

  const accounts = data?.data ?? []

  return (
    <div className="space-y-4">
      <PaymentAccountCreateDialog />
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm text-destructive">Failed to load accounts: {String(error)}</p>
      ) : accounts.length === 0 ? (
        <EmptyState title="No payment accounts" description="Register an account for a payment channel." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Account</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Holder</TableHead>
              <TableHead>Number</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.map((account) => (
              <TableRow key={account.id}>
                <TableCell className="font-medium">#{account.id}</TableCell>
                <TableCell>{account.paymentMethod}</TableCell>
                <TableCell>{account.accountName}</TableCell>
                <TableCell>{account.accountNumber}</TableCell>
                <TableCell>
                  <Badge variant={account.isActive ? 'default' : 'secondary'}>
                    {account.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setViewingId(account.id)}>
                      View
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditing(account)}>
                      Edit
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {editing ? (
        <PaymentAccountEditDialog
          account={editing}
          open={!!editing}
          onOpenChange={(open) => { if (!open) setEditing(null) }}
        />
      ) : null}

      <PaymentAccountDetailDialog
        id={viewingId}
        open={viewingId != null}
        onOpenChange={(open) => { if (!open) setViewingId(null) }}
      />
    </div>
  )
}
