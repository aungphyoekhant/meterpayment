import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { NfcPayment } from '@/features/nfc/nfc-payment'

function NfcPaymentPage() {
  return <div className="space-y-6"><PageHeader title="NFC card payment" description="Preview and confirm an authenticated counter payment" /><NfcPayment /></div>
}

export const Route = createFileRoute('/(app)/_layout/nfc/payments')({
  component: NfcPaymentPage,
  head: () => ({ meta: [{ title: 'NFC card payment · Meter Payment' }] }),
})
