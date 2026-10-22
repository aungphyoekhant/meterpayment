import { createFileRoute } from '@tanstack/react-router'
import { PaymentAccountsList } from '@/features/payment-accounts/payment-accounts-list'

function PaymentAccounts() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Payment accounts</h1>
        <p className="text-muted-foreground">Payment channel accounts received against</p>
      </div>
      <PaymentAccountsList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/payment-accounts')({
  component: PaymentAccounts,
})
