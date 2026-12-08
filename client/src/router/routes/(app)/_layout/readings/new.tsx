import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { ReadingFormPage } from '@/features/readings/reading-form-page'
export const Route = createFileRoute('/(app)/_layout/readings/new')({ component: () => <div className="space-y-6"><PageHeader title="Create reading" description="Record a meter reading" /><ReadingFormPage /></div>, head: () => ({ meta: [{ title: 'Create reading · Meter Payment' }] }) })
