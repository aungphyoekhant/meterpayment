import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { CardWalletPage } from '@/features/nfc/card-wallet-page'
export const Route = createFileRoute('/(app)/_layout/wallet')({ component: () => <div className="space-y-6"><PageHeader title="My card wallet" description="Top up and review your NFC card balance." /><CardWalletPage /></div> })
