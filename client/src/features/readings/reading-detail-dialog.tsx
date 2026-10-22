import { useQuery } from '@tanstack/react-query'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { RecordDetails } from '@/components/record-details'
import { readingsService } from '@/services/readings.service'

export function ReadingDetailDialog({
  id,
  open,
  onOpenChange,
}: {
  id: number | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['readings', 'detail', id],
    queryFn: () => readingsService.get(id!),
    enabled: open && id != null,
  })

  const reading = data?.data

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reading #{id}</DialogTitle>
          <DialogDescription>Meter reading captured from the device.</DialogDescription>
        </DialogHeader>
        {isLoading || !reading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <RecordDetails
            fields={[
              { label: 'Reading', value: reading.reading },
              { label: 'Meter', value: `#${reading.meterId}` },
              { label: 'Reading date', value: new Date(reading.readingDate).toLocaleString() },
              { label: 'Recorded at', value: new Date(reading.createdAt).toLocaleString() },
            ]}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
