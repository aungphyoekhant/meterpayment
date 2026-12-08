import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { PaymentFormPage } from '@/features/payments/payment-form-page'
export const Route = createFileRoute('/(app)/_layout/payments/new')({ component: () => <div className="space-y-6"><PageHeader title="Create payment" description="Record a payment against a bill" /><PaymentFormPage /></div>, head: () => ({ meta: [{ title: 'Create payment · Meter Payment' }] }) })
