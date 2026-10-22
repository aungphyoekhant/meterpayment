import { createFileRoute } from '@tanstack/react-router'
import { ReadingsList } from '@/features/readings/readings-list'
import { PageHeader } from '@/components/page-header'

function Readings() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Readings"
        description="Meter readings captured from devices"
      />
      <ReadingsList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/readings')({
  component: Readings,
  head: () => ({ meta: [{ title: 'Readings · Meter Payment' }] }),
})
