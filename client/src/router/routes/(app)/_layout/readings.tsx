import { createFileRoute } from '@tanstack/react-router'
import { ReadingsList } from '@/features/readings/readings-list'

function Readings() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Readings</h1>
        <p className="text-muted-foreground">Meter readings captured from devices</p>
      </div>
      <ReadingsList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/readings')({
  component: Readings,
})
