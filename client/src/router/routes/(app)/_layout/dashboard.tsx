import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import { metersService } from '@/services/meters.service'
import { paymentsService } from '@/services/payments.service'
import { billsService } from '@/services/bills.service'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

function StatCard({
  title,
  value,
  isLoading,
  hint,
}: {
  title: string
  value: string
  isLoading: boolean
  hint?: string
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
          <>
            <p className="text-3xl font-semibold">{value}</p>
            {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
          </>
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

  const payments = useQuery({
    queryKey: ['payments', 'list'],
    queryFn: () => paymentsService.list({ limit: 5 }),
  })

  const paymentTotal = useQuery({
    queryKey: ['payments', 'total'],
    queryFn: paymentsService.total,
  })

  const bills = useQuery({
    queryKey: ['bills', 'all', { search: '' }],
    queryFn: () => billsService.list({ limit: 100 }),
  })

  const billList = bills.data?.data.data ?? []
  const unpaid = billList.filter((bill) => bill.status !== 'PAID').length
  const recentPayments = payments.data?.data.data ?? []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-muted-foreground">System overview</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total meters"
          value={String(meters.data?.data.meta.total ?? '—')}
          isLoading={meters.isLoading}
        />
        <StatCard
          title="Total payments"
          value={
            paymentTotal.data
              ? Number(paymentTotal.data.data).toLocaleString()
              : '—'
          }
          isLoading={paymentTotal.isLoading}
        />
        <StatCard
          title="Bills issued"
          value={String(bills.data?.data.meta.total ?? '—')}
          isLoading={bills.isLoading}
        />
        <StatCard
          title="Unpaid bills"
          value={String(unpaid)}
          isLoading={bills.isLoading}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent payments</CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link to="/payments">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {payments.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : recentPayments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentPayments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell className="font-medium">#{payment.billId}</TableCell>
                    <TableCell>{payment.amount}</TableCell>
                    <TableCell>{payment.paymentMethod}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          payment.status === 'APPROVED' ? 'default' : 'secondary'
                        }
                      >
                        {payment.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/dashboard')({
  component: Dashboard,
})
