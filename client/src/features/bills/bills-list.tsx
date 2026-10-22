import { useState } from 'react'

import { useBills } from '@/features/bills/use-bills'
import { PayBillDialog } from '@/features/bills/pay-bill-dialog'
import { BillCreateDialog } from '@/features/bills/bill-form'
import { BillsTable } from '@/features/bills/bills-table'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/empty-state'
import type { BillListItem } from '@/types'

export function BillsList() {
  const [createOpen, setCreateOpen] = useState(false)
  const [paying, setPaying] = useState<BillListItem | null>(null)

  const { bills, isLoading, isError, error, refetch } = useBills()

  return (
    <>
      <BillsTable
        bills={bills}
        isLoading={isLoading}
        error={isError ? error : undefined}
        onRetry={() => void refetch()}
        onPay={setPaying}
        showMeter
        toolbar={
          <Button onClick={() => setCreateOpen(true)}>Create bill</Button>
        }
        empty={
          <EmptyState
            title="No bills yet"
            description="Create a bill from a reading to charge the meter holder."
            action={
              <Button onClick={() => setCreateOpen(true)}>Create bill</Button>
            }
          />
        }
      />

      <BillCreateDialog open={createOpen} onOpenChange={setCreateOpen} />

      <PayBillDialog
        bill={paying}
        open={paying != null}
        onOpenChange={(open) => {
          if (!open) setPaying(null)
        }}
      />
    </>
  )
}
