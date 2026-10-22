import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { metersService } from '@/services/meters.service'
import { paymentsService } from '@/services/payments.service'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

function StatCard({
  title,
  value,
  isLoading,
}: {
  title: string
  value: string
  isLoading: boolean
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <p className="text-3xl font-semibold">{value}</p>
        )}
      </CardContent>
    </Card>
  )
}

function Dashboard() {
  const meters = useQuery({
    queryKey: ['meters', 'all', { search: '' }],
    queryFn: () => metersService.list({ limit: 1 }),
  })

  const total = useQuery({
    queryKey: ['payments', 'total'],
    queryFn: paymentsService.total,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-muted-foreground">System overview</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:max-w-xl">
        <StatCard
          title="Total meters"
          value={String(meters.data?.data.meta.total ?? '—')}
          isLoading={meters.isLoading}
        />
        <StatCard
          title="Total payments"
          value={total.data ? total.data.data.toLocaleString() : '—'}
          isLoading={total.isLoading}
        />
      </div>
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/dashboard')({
  component: Dashboard,
})
