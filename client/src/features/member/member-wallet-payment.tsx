import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Nfc } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { errorMessage } from '@/services/api-error'
import { nfcService } from '@/services/nfc.service'
import type { BillListItem } from '@/types'

export function MemberWalletPayment({ bill, onClose }: { bill: BillListItem; onClose: () => void }) {
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [error, setError] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const payment = useApiMutation({
    mutationFn: () => nfcService.payMemberBill(bill.id, { requestId, amount: bill.amount }),
    onSuccess: ({ data }) => {
      if (!data.success) {
        setError(data.message ?? 'Payment could not be completed. Check your wallet balance and try again.')
        setRequestId(crypto.randomUUID())
        return
      }
      void queryClient.invalidateQueries({ queryKey: ['bills'] })
      void queryClient.invalidateQueries({ queryKey: ['payments'] })
      void queryClient.invalidateQueries({ queryKey: ['meter-wallet'] })
      toast.success(`Bill #${bill.id} paid with your NFC wallet`)
      onClose()
    },
    onError: (reason) => setError(errorMessage(reason)),
  })

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !payment.isPending) onClose() }}>
      <DialogContent showCloseButton={!payment.isPending}>
        <DialogHeader>
          <Nfc aria-hidden="true" className="mb-2 size-6 text-primary" />
          <DialogTitle>Pay bill #{bill.id} with NFC wallet</DialogTitle>
          <DialogDescription>Confirm to deduct {bill.amount} MMK from your linked card’s wallet.</DialogDescription>
        </DialogHeader>
        {error ? <p role="alert" className="text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={payment.isPending}>Close</Button>
          <Button disabled={payment.isPending} onClick={() => { setError(null); payment.mutate() }}>
            {payment.isPending ? 'Processing…' : 'Confirm payment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
