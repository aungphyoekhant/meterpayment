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
