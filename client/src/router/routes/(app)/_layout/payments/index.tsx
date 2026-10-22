import { createFileRoute } from '@tanstack/react-router'
import { PaymentsList } from '@/features/payments/payments-list'

function Payments() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Payments</h1>
        <p className="text-muted-foreground">Recorded payments</p>
      </div>
      <PaymentsList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/payments/')({
  component: Payments,
})
