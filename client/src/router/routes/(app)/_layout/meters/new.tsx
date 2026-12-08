import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { MeterFormPage } from '@/features/meter/meter-form-page'

export const Route = createFileRoute('/(app)/_layout/meters/new')({
  component: () => <div className="space-y-6"><PageHeader title="Create meter" description="Register a meter on a dedicated page" /><MeterFormPage includeBillingType /></div>,
  head: () => ({ meta: [{ title: 'Create meter · Meter Payment' }] }),
})
