import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import { useState } from 'react'

import { metersService } from '@/services/meters.service'
import { useBills } from '@/features/bills/use-bills'
import { BillsTable } from '@/features/bills/bills-table'
import { PayBillDialog } from '@/features/bills/pay-bill-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/status-badge'
import { PageHeader } from '@/components/page-header'
import type { BillListItem } from '@/types'

/** Every bill issued for one meter, with the meter details on top. */
export function MeterBills() {
  const { id } = useParams({ from: '/(app)/_layout/meters/$id/bills' })
  const meterId = Number(id)
  const [paying, setPaying] = useState<BillListItem | null>(null)

  const { data, isLoading: meterLoading } = useQuery({
    queryKey: ['meters', 'detail', id],
    queryFn: () => metersService.get(meterId),
  })

  const { bills, isLoading, isError, error, refetch } = useBills(meterId)

  const meter = data?.data

  return (
    <div className="space-y-6">
      <PageHeader
        title={meter ? `Bills for ${meter.meterNumber}` : 'Meter bills'}
        description={
          meter
            ? `${meter.memberName}${meter.phone ? ` · ${meter.phone}` : ''}`
            : 'Every bill issued for this meter'
        }
        actions={
          <Button asChild variant="outline">
            <Link to="/meters/$id" params={{ id }}>
              Back to meter
            </Link>
          </Button>
        }
      />

      {meter ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Meter
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-4">
            <Field label="Meter number" value={meter.meterNumber} />
            <Field label="Member" value={meter.memberName} />
            <Field label="Address" value={meter.address ?? '—'} />
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Status</p>
              <StatusBadge status={meter.status} />
            </div>
          </CardContent>
        </Card>
      ) : meterLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : null}

      <BillsTable
        bills={bills}
        isLoading={isLoading}
        error={isError ? error : undefined}
        onRetry={() => void refetch()}
        onPay={setPaying}
        searchPlaceholder="Search by bill, reading or amount…"
      />

      <PayBillDialog
        bill={paying}
        open={paying != null}
        onOpenChange={(open) => {
          if (!open) setPaying(null)
        }}
      />
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  )
}
