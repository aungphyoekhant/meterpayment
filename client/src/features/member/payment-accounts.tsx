import { useQuery } from '@tanstack/react-query'
import { QrCode } from 'lucide-react'

import { paymentAccountsService } from '@/services/payment-accounts.service'
import { fileUrl } from '@/lib/files'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * The accounts members pay into, with the QR image for each channel. The
 * backend returns the storage key, so the image URL is built from it.
 */
export function PaymentAccounts() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['payment-accounts', 'list'],
    queryFn: () => paymentAccountsService.list(),
    staleTime: 5 * 60_000,
  })

  const accounts = (data?.data ?? []).filter((account) => account.isActive)

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 2 }).map((_, index) => (
          <Skeleton key={index} className="h-44 w-full" />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <p className="text-sm text-destructive">
        Could not load payment accounts: {String(error)}
      </p>
    )
  }

  if (accounts.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No payment accounts are active right now. Please ask the office how to
        pay.
      </p>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {accounts.map((account) => {
        const qr = fileUrl(account.qrImageKey)
        return (
          <Card key={account.id}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between text-base">
                <span>{account.paymentMethod}</span>
                <Badge variant="secondary">Active</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {qr ? (
                <img
                  src={qr}
                  alt={`${account.paymentMethod} QR code`}
                  className="h-32 w-32 rounded-md border bg-white object-contain"
                />
              ) : (
                <div className="flex h-32 w-32 items-center justify-center rounded-md border bg-muted">
                  <QrCode className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
              <div className="space-y-1 text-sm">
                <p className="font-medium">{account.accountName}</p>
                <p className="text-muted-foreground">{account.accountNumber}</p>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
