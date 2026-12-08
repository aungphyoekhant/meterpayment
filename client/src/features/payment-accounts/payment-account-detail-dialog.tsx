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
import { paymentAccountsService } from '@/services/payment-accounts.service'
import { fileUrl } from '@/lib/files'

export function PaymentAccountDetailDialog({
  id,
  open,
  onOpenChange,
}: {
  id: number | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['payment-accounts', 'detail', id],
    queryFn: () => paymentAccountsService.get(id!),
    enabled: open && id != null,
  })

  const account = data?.data

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Payment account #{id}</DialogTitle>
          <DialogDescription>Where members pay for this channel.</DialogDescription>
        </DialogHeader>
        {isLoading || !account ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <RecordDetails
            fields={[
              { label: 'Channel', value: account.paymentMethod },
              { label: 'Account holder', value: account.accountName },
              { label: 'Account number', value: account.accountNumber },
              {
                label: 'QR image',
                value: account.qrImageKey ? (
                  <img
                    src={fileUrl(account.qrImageKey)}
                    alt={`${account.paymentMethod} QR code`}
                    className="h-32 w-32 rounded-lg object-contain shadow-sm"
                  />
                ) : '—',
              },
              {
                label: 'Status',
                value: <Badge>{account.isActive ? 'Active' : 'Inactive'}</Badge>,
              },
              { label: 'Created', value: new Date(account.createdAt).toLocaleString() },
            ]}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
