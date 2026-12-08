import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { BillFormPage } from '@/features/bills/bill-form-page'
export const Route = createFileRoute('/(app)/_layout/bills/new')({ component: () => <div className="space-y-6"><PageHeader title="Create bill" description="Create a bill from a reading" /><BillFormPage /></div>, head: () => ({ meta: [{ title: 'Create bill · Meter Payment' }] }) })
