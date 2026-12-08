import { useQuery } from '@tanstack/react-query'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { RecordDetails } from '@/components/record-details'
import { paymentsService } from '@/services/payments.service'
import { fileUrl } from '@/lib/files'

export function PaymentDetailDialog({
  id,
  open,
  onOpenChange,
}: {
  id: number | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['payments', 'detail', id],
    queryFn: () => paymentsService.get(id!),
    enabled: open && id != null,
  })

  const payment = data?.data

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Payment #{id}</DialogTitle>
          <DialogDescription>Receipt and settlement details.</DialogDescription>
        </DialogHeader>
        {isLoading || !payment ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <RecordDetails
            fields={[
              { label: 'Bill', value: `#${payment.billId}` },
              { label: 'Amount', value: payment.amount },
              { label: 'Method', value: payment.paymentMethod },
              { label: 'Receipt number', value: payment.receiptNumber },
              {
                label: 'Status',
                value: <Badge>{payment.status}</Badge>,
              },
              {
                label: 'Paid at',
                value: payment.paidAt ? new Date(payment.paidAt).toLocaleString() : '—',
              },
              {
                label: 'Transaction image',
                value: payment.transactionImage ? (
                  <img
                    src={fileUrl(payment.transactionImage)}
                    alt="Payment transaction receipt"
                    className="h-28 w-28 rounded-lg object-cover shadow-sm"
                  />
                ) : '—',
              },
              { label: 'Created', value: new Date(payment.createdAt).toLocaleString() },
            ]}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
