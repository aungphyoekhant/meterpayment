import { useState } from 'react'

import { useMemberBills } from './use-member-bills'
import { PayBillDialog } from './pay-bill-dialog'
import { errorStatus } from '@/services/api-error'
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
import { StatusBadge } from '@/components/status-badge'
import { EmptyState } from '@/components/empty-state'
import type { BillListItem } from '@/types'

export function MemberBills() {
  const [paying, setPaying] = useState<BillListItem | null>(null)

  const { bills, isLoading, isError, error } = useMemberBills()

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    )
  }

  if (isError) {
    // The bill list is owner-only on the backend, so a member token gets 403.
    if (errorStatus(error) === 403) {
      return (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          Bill history is only available to the office. Please pay at the
          counter with your meter number.
        </p>
      )
    }
    return (
      <p className="text-sm text-destructive">
        Could not load bills: {String(error)}
      </p>
    )
  }

  if (bills.length === 0) {
    return (
      <EmptyState
        title="No bills yet"
        description="Bills appear here once the office issues one for this meter."
      />
    )
  }

  return (
    <>
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bill</TableHead>
              <TableHead>Previous</TableHead>
              <TableHead>Current</TableHead>
              <TableHead className="text-right">Consumption</TableHead>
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
                <TableCell>{bill.previousReading}</TableCell>
                <TableCell>{bill.currentReading}</TableCell>
                <TableCell className="text-right">{bill.usage}</TableCell>
                <TableCell className="text-right font-medium">{bill.amount}</TableCell>
                <TableCell>
                  <StatusBadge status={bill.status} />
                </TableCell>
                <TableCell>{new Date(bill.dueDate).toLocaleDateString()}</TableCell>
                <TableCell className="text-right">
                  {bill.status === 'PAID' ? (
                    <span className="text-sm text-muted-foreground">Paid</span>
                  ) : (
                    <Button size="sm" onClick={() => setPaying(bill)}>
                      Pay
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <PayBillDialog
        bill={paying}
        open={paying != null}
        onOpenChange={(open) => {
          if (!open) setPaying(null)
        }}
      />
    </>
  )
}
