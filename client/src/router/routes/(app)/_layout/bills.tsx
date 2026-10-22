import { createFileRoute } from '@tanstack/react-router'
import { BillsList } from '@/features/bills/bills-list'

function Bills() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Bills</h1>
        <p className="text-muted-foreground">Water payment bills issued to meters</p>
      </div>
      <BillsList />
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/bills')({
  component: Bills,
})
