import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { NfcCardFormPage } from '@/features/nfc/nfc-card-form-page'

function NfcCardCreatePage() {
  const { forWallet } = Route.useSearch()
  return <div className="space-y-6"><PageHeader title="Create NFC card" description="Register a new physical card" /><NfcCardFormPage forWallet={forWallet} /></div>
}

export const Route = createFileRoute('/(app)/_layout/nfc/new')({
  validateSearch: (search: Record<string, unknown>): { forWallet?: boolean } =>
    search.forWallet === true ? { forWallet: true } : {},
  component: NfcCardCreatePage,
  head: () => ({ meta: [{ title: 'Create NFC card · Meter Payment' }] }),
})
