import { createFileRoute } from '@tanstack/react-router'
import { BillsList } from '@/features/bills/bills-list'
import { PageHeader } from '@/components/page-header'

function Bills() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Bills"
        description="Water payment bills issued to meters"
      />
      <BillsList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/bills')({
  component: Bills,
  head: () => ({ meta: [{ title: 'Bills · Meter Payment' }] }),
})
