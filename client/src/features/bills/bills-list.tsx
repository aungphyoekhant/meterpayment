import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'

import { useBills } from '@/features/bills/use-bills'
import { PayBillDialog } from '@/features/bills/pay-bill-dialog'
import { BillsTable } from '@/features/bills/bills-table'
import { BillBatchDialog } from '@/features/bills/bill-batch-dialog'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/empty-state'
import type { BillListItem } from '@/types'
import { billsService } from '@/services/bills.service'

export function BillsList() {
  const [paying, setPaying] = useState<BillListItem | null>(null)

  const { bills, isLoading, isError, error, refetch } = useBills()
  const billingMode = useQuery({
    queryKey: ['bill-batch-settings'],
    queryFn: billsService.batchSettings,
  })
  const allowSingleBill = billingMode.data?.data.reviewRequired === false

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
          <div className="flex flex-wrap gap-2">
            {billingMode.isError && (
              <Button variant="outline" onClick={() => void billingMode.refetch()}>
                Retry loading billing settings
              </Button>
            )}
            {billingMode.data?.data.reviewRequired && <BillBatchDialog />}
            {allowSingleBill && (
              <Button variant="outline" asChild><Link to="/bills/new">Create single bill</Link></Button>
            )}
          </div>
        }
        empty={
          <EmptyState
            title="No bills yet"
            description="Issued bills will appear here."
          />
        }
      />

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
