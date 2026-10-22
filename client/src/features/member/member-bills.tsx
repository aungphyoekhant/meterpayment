import { useState } from 'react'

import { useBills } from '@/features/bills/use-bills'
import { PayBillDialog } from '@/features/bills/pay-bill-dialog'
import { getMemberMeter } from '@/features/member/session'
import { errorStatus } from '@/services/api-error'
import { BillsTable } from '@/features/bills/bills-table'
import type { BillListItem } from '@/types'

export function MemberBills() {
  const [paying, setPaying] = useState<BillListItem | null>(null)
  const meter = getMemberMeter()

  const { bills, isLoading, isError, error, refetch } = useBills(meter?.id)

  if (isError) {
    // The bill list is owner-only on the backend, so a member token gets 403.
    if (errorStatus(error) === 403) {
      return (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          Bill history is only available to the office. Please pay at the
          counter with your meter number.
        </p>
      )
    }
    return (
      <p className="text-sm text-destructive">
        Could not load bills: {String(error)}
      </p>
    )
  }

  return (
    <>
      <BillsTable
        bills={bills}
        isLoading={isLoading}
        error={undefined}
        onRetry={() => void refetch()}
        onPay={setPaying}
        searchPlaceholder="Search by bill, reading or amount…"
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
