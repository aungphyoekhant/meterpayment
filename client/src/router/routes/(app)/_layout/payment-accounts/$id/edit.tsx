import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/page-header'
import { PaymentAccountFormPage } from '@/features/payment-accounts/payment-account-form-page'
import { paymentAccountsService } from '@/services/payment-accounts.service'
function EditPaymentAccountPage() {
  const { id } = Route.useParams()
  const query = useQuery({ queryKey: ['payment-account', id], queryFn: () => paymentAccountsService.get(Number(id)) })

  return <div className="space-y-6"><PageHeader title="Edit payment account" description="Update a payment channel" />{query.isLoading ? <p className="text-sm text-muted-foreground">Loading account…</p> : query.isError ? <p className="rounded-md bg-destructive/10 p-4 text-sm text-destructive">Could not load this account.</p> : <PaymentAccountFormPage account={query.data?.data} />}</div>
}

export const Route = createFileRoute('/(app)/_layout/payment-accounts/$id/edit')({ component: EditPaymentAccountPage, head: () => ({ meta: [{ title: 'Edit payment account · Meter Payment' }] }) })
