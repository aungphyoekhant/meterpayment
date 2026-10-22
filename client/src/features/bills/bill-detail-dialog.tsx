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
import { billsService } from '@/services/bills.service'

export function BillDetailDialog({
  id,
  open,
  onOpenChange,
}: {
  id: number | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['bills', 'detail', id],
    queryFn: () => billsService.get(id!),
    enabled: open && id != null,
  })

  const bill = data?.data

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Bill #{id}</DialogTitle>
          <DialogDescription>Consumption and amount due.</DialogDescription>
        </DialogHeader>
        {isLoading || !bill ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <RecordDetails
            fields={[
              { label: 'Meter', value: `#${bill.meterId}` },
              { label: 'Reading', value: `#${bill.readingId}` },
              { label: 'Previous reading', value: bill.previousReading },
              { label: 'Current reading', value: bill.currentReading },
              { label: 'Usage', value: bill.usage },
              { label: 'Unit price', value: bill.unitPrice },
              { label: 'Amount', value: bill.amount },
              { label: 'Status', value: <Badge>{bill.status}</Badge> },
              { label: 'Due', value: new Date(bill.dueDate).toLocaleDateString() },
            ]}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
