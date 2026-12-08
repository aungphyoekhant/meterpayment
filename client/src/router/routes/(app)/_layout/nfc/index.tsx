import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { NfcCardsList } from '@/features/nfc/nfc-cards-list'

function NfcCardsPage() {
  return <div className="space-y-6"><PageHeader title="NFC cards" description="Manage customer and employee card assignments" /><NfcCardsList /></div>
}

export const Route = createFileRoute('/(app)/_layout/nfc/')({
  component: NfcCardsPage,
  head: () => ({ meta: [{ title: 'NFC cards · Meter Payment' }] }),
})
