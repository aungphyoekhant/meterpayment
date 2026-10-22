import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { billsService } from '@/services/bills.service'
import { Input } from '@/components/ui/input'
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
import { BillCreateDialog } from './bill-form'
import { BillDetailDialog } from './bill-detail-dialog'

export function BillsList() {
  const [search, setSearch] = useState('')
  const [viewingId, setViewingId] = useState<number | null>(null)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['bills', 'all', { search }],
    queryFn: () => billsService.list({ search: search || undefined, limit: 50 }),
    staleTime: 30_000,
  })

  const bills = data?.data.data ?? []
  const meta = data?.data.meta

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Input placeholder="Search bills…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
        <BillCreateDialog />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm text-destructive">Failed to load bills: {String(error)}</p>
      ) : bills.length === 0 ? (
        <EmptyState title="No bills" description="Create a bill to bill a reading." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bill</TableHead>
              <TableHead>Meter</TableHead>
              <TableHead>Reading</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Due</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bills.map((bill) => (
              <TableRow key={bill.id}>
                <TableCell className="font-medium">#{bill.id}</TableCell>
                <TableCell>#{bill.meterId}</TableCell>
                <TableCell>#{bill.readingId}</TableCell>
                <TableCell className="text-right">{bill.amount}</TableCell>
                <TableCell>{bill.status}</TableCell>
                <TableCell>{new Date(bill.dueDate).toLocaleDateString()}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost" onClick={() => setViewingId(bill.id)}>
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <p className="text-sm text-muted-foreground">
        {meta ? `${meta.total} bill(s) · page ${meta.page} of ${meta.totalPages}` : ''}
      </p>

      <BillDetailDialog
        id={viewingId}
        open={viewingId != null}
        onOpenChange={(open) => { if (!open) setViewingId(null) }}
      />
    </div>
  )
}
