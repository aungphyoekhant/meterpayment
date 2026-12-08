import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { PaymentAccountFormPage } from '@/features/payment-accounts/payment-account-form-page'
export const Route = createFileRoute('/(app)/_layout/payment-accounts/new')({ component: () => <div className="space-y-6"><PageHeader title="Create payment account" description="Register a payment channel" /><PaymentAccountFormPage /></div>, head: () => ({ meta: [{ title: 'Create payment account · Meter Payment' }] }) })
