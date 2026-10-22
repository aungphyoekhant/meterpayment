import { createFileRoute } from '@tanstack/react-router'
import { PaymentsList } from '@/features/payments/payments-list'
import { PageHeader } from '@/components/page-header'

function Payments() {
  return (
    <div className="space-y-6">
      <PageHeader title="Payments" description="Recorded payments" />
      <PaymentsList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/payments/')({
  component: Payments,
  head: () => ({ meta: [{ title: 'Payments · Meter Payment' }] }),
})
