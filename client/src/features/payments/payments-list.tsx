import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { paymentsService } from '@/services/payments.service'
import { ApiError } from '@/services/api-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { EmptyState } from '@/components/empty-state'
import { PaymentCreateDialog } from './payment-form'
import { PaymentDetailDialog } from './payment-detail-dialog'

export function PaymentsList() {
  const queryClient = useQueryClient()
  const [viewingId, setViewingId] = useState<number | null>(null)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['payments', 'list'],
    queryFn: () => paymentsService.list({ limit: 50 }),
    staleTime: 30_000,
  })

  const approve = useMutation({
    mutationFn: (id: number) => paymentsService.approve(id),
    onSuccess: () => {
      toast.success('Payment approved')
      void queryClient.invalidateQueries({ queryKey: ['payments'] })
      void queryClient.invalidateQueries({ queryKey: ['bills'] })
    },
    onError: (error) => toast.error(ApiError.from(error)),
  })

  const payments = data?.data.data ?? []
  const meta = data?.data.meta

  return (
    <div className="space-y-4">
      <PaymentCreateDialog />
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm text-destructive">Failed to load payments: {String(error)}</p>
      ) : payments.length === 0 ? (
        <EmptyState title="No payments" description="Record a payment against a bill." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bill</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Receipt</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Paid at</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell className="font-medium">#{payment.billId}</TableCell>
                <TableCell>{payment.amount}</TableCell>
                <TableCell>{payment.paymentMethod}</TableCell>
                <TableCell>{payment.receiptNumber}</TableCell>
                <TableCell>
                  <Badge variant={payment.status === 'APPROVED' ? 'default' : 'secondary'}>
                    {payment.status}
                  </Badge>
                </TableCell>
                <TableCell>{payment.paidAt ? new Date(payment.paidAt).toLocaleDateString() : '—'}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setViewingId(payment.id)}>
                      View
                    </Button>
                    {payment.status === 'PENDING' ? (
                      <Button size="sm" onClick={() => approve.mutate(payment.id)}>
                        Approve
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <p className="text-sm text-muted-foreground">
        {meta ? `${meta.total} payment(s) · page ${meta.page} of ${meta.totalPages}` : ''}
      </p>

      <PaymentDetailDialog
        id={viewingId}
        open={viewingId != null}
        onOpenChange={(open) => { if (!open) setViewingId(null) }}
      />
    </div>
  )
}
