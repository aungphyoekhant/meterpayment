import { useQuery } from '@tanstack/react-query'
import { paymentsService } from '@/services/payments.service'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { PaymentStatus } from '@/types'

const STATUS_VARIANT: Record<PaymentStatus, 'default' | 'secondary' | 'outline'> = {
  PENDING: 'outline',
  APPROVED: 'default',
  REJECTED: 'secondary',
}

export function PaymentList() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['payments', 'list'],
    queryFn: () => paymentsService.list({ limit: 50 }),
  })

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    )
  }

  if (isError || !data) {
    return <p className="text-sm text-destructive">Failed to load payments: {String(error)}</p>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Bill</TableHead>
          <TableHead>Amount</TableHead>
          <TableHead>Method</TableHead>
          <TableHead>Receipt</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Paid at</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.data.data.map((payment) => (
          <TableRow key={payment.id}>
            <TableCell className="font-medium">#{payment.billId}</TableCell>
            {/* Decimal columns arrive as strings. */}
            <TableCell>{payment.amount}</TableCell>
            <TableCell>{payment.paymentMethod}</TableCell>
            <TableCell>{payment.receiptNumber}</TableCell>
            <TableCell>
              <Badge variant={STATUS_VARIANT[payment.status]}>
                {payment.status}
              </Badge>
            </TableCell>
            <TableCell>
              {payment.paidAt
                ? new Date(payment.paidAt).toLocaleDateString()
                : '—'}
            </TableCell>
          </TableRow>
        ))}
        {data.data.data.length === 0 && (
          <TableRow>
            <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
              No payments found.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  )
}
