import { createFileRoute } from '@tanstack/react-router'
import { MeterList } from '@/features/meter/meter-list'
import { PageHeader } from '@/components/page-header'

function Meters() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Meters"
        description="All registered meters and their members"
      />
      <MeterList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/meters/')({
  component: Meters,
  head: () => ({ meta: [{ title: 'Meters · Meter Payment' }] }),
})
