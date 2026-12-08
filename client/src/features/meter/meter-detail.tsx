import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'

import { metersService } from '@/services/meters.service'
import { paymentsService } from '@/services/payments.service'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { PageHeader } from '@/components/page-header'
import { Nfc } from 'lucide-react'

export function MeterDetail() {
  const { id } = useParams({ from: '/(app)/_layout/meters/$id/' })

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['meters', 'detail', id],
    queryFn: () => metersService.get(Number(id)),
  })

  // GET /payments/meter/:id/total
  const total = useQuery({
    queryKey: ['payments', 'total', { meterId: id }],
    queryFn: () => paymentsService.totalForMeter(Number(id)),
    enabled: !isError && !isLoading,
    retry: false,
  })

  const meter = data?.data

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-destructive">
          Failed to load meter: {String(error)}
        </p>
        <Button asChild variant="outline">
          <Link to="/meters">Back to meters</Link>
        </Button>
      </div>
    )
  }

  if (!meter) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Meter not found.</p>
        <Button asChild variant="outline">
          <Link to="/meters">Back to meters</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={meter.meterNumber}
        description={meter.memberName}
        actions={
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link to="/meters/$id/bills" params={{ id }}>
                View bills
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/meters">Back to meters</Link>
            </Button>
          </div>
        }
      />

      <div className="flex items-center gap-2">
        <StatusBadge status={meter.status} />
        <StatusBadge status={meter.role} label={meter.role} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <DetailField label="Meter ID" value={String(meter.id)} />
          <DetailField label="Member name" value={meter.memberName} />
          <DetailField label="Phone" value={meter.phone ?? '—'} />
          <DetailField label="Address" value={meter.address ?? '—'} />
          <DetailField label="Status" value={meter.status} />
          <DetailField label="Meter role" value={meter.role} />
          <DetailField label="User ID" value={String(meter.userId ?? '—')} />
          <DetailField
            label="Total paid"
            value={total.data ? Number(total.data.data).toLocaleString() : '—'}
          />
          <DetailField
            label="Registered"
            value={new Date(meter.createdAt).toLocaleDateString()}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Nfc className="size-5 text-primary" />Linked NFC cards</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {meter.nfcCards?.length ? meter.nfcCards.map((card) => (
            <div key={card.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
              <Link to="/nfc/cards/$id/edit" params={{ id: String(card.id) }} className="font-mono font-medium underline underline-offset-4">{card.cardIdentifier}</Link>
              <StatusBadge status={card.status} />
            </div>
          )) : <p className="text-sm text-muted-foreground">No NFC card is linked to this meter.</p>}
          <Button asChild variant="outline"><Link to="/nfc">Manage NFC cards</Link></Button>
        </CardContent>
      </Card>

      <Separator />
    </div>
  )
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  )
}
