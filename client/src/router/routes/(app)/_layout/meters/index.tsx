import { createFileRoute } from '@tanstack/react-router'
import { MeterList } from '@/features/meter/meter-list'

function Meters() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Meters</h1>
        <p className="text-muted-foreground">All registered meters</p>
      </div>
      <MeterList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/meters/')({
  component: Meters,
})
