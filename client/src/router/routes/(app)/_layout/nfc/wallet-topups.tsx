import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { CardWalletTopUpsPage } from '@/features/nfc/card-wallet-topups-page'
export const Route = createFileRoute('/(app)/_layout/nfc/wallet-topups')({ component: () => <div className="space-y-6"><PageHeader title="Card wallet top-ups" description="Review and approve NFC card wallet requests." /><CardWalletTopUpsPage /></div> })
