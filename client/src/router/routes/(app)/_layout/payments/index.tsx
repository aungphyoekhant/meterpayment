import { createFileRoute } from '@tanstack/react-router'
import { PaymentList } from '@/features/payment/payment-list'

function Payments() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Payments</h1>
        <p className="text-muted-foreground">Recorded payments</p>
      </div>
      <PaymentList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/payments/')({
  component: Payments,
})
