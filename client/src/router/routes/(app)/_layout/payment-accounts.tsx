import { createFileRoute } from '@tanstack/react-router'
import { PaymentAccountsList } from '@/features/payment-accounts/payment-accounts-list'
import { PageHeader } from '@/components/page-header'

function PaymentAccounts() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment accounts"
        description="Payment channel accounts members pay into"
      />
      <PaymentAccountsList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/payment-accounts')({
  component: PaymentAccounts,
  head: () => ({ meta: [{ title: 'Payment accounts · Meter Payment' }] }),
})
