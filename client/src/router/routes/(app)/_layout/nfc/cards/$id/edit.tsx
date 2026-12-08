import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { NfcCardFormPage } from '@/features/nfc/nfc-card-form-page'

function NfcCardEditPage() {
  const { id } = Route.useParams()
  return <div className="space-y-6"><PageHeader title="Edit NFC card" description="Update assignment and card details" /><NfcCardFormPage cardId={Number(id)} /></div>
}

export const Route = createFileRoute('/(app)/_layout/nfc/cards/$id/edit')({
  component: NfcCardEditPage,
  head: () => ({ meta: [{ title: 'Edit NFC card · Meter Payment' }] }),
})
