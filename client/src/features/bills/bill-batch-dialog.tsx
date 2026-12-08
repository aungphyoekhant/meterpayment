import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/form-field'
import { billsService, type BillBatchInput } from '@/services/bills.service'
import { errorMessage } from '@/services/api-error'

const readingDate = new Intl.DateTimeFormat(undefined, {
  timeZone: 'Asia/Yangon',
  dateStyle: 'medium',
})

export function BillBatchDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Review bill batch</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Review postpaid bills</DialogTitle>
          <DialogDescription>
            Check the opening and current readings before issuing bills for the month.
          </DialogDescription>
        </DialogHeader>
        <BillBatchForm />
      </DialogContent>
    </Dialog>
  )
}

function BillBatchForm() {
  const queryClient = useQueryClient()
  const [input, setInput] = useState<BillBatchInput | null>(null)
  const preview = useMutation({
    mutationFn: billsService.previewBatch,
  })
  const issue = useMutation({
    mutationFn: billsService.issueBatch,
    onSuccess: () => {
      preview.reset()
      void queryClient.invalidateQueries({ queryKey: ['bills'] })
      void queryClient.invalidateQueries({ queryKey: ['meters'] })
    },
  })
  const rows = preview.data?.data.rows
  const ready = rows?.filter((row) => row.status === 'READY').length ?? 0
  const busy = preview.isPending || issue.isPending
  const error = issue.error ?? preview.error

  function resetReview() {
    preview.reset()
    issue.reset()
    setInput(null)
  }

  function previewBills(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const values = {
      period: String(form.get('period')),
      unitPrice: String(form.get('unitPrice')),
      dueDate: String(form.get('dueDate')),
    }
    issue.reset()
    setInput(values)
    preview.mutate(values)
  }

  return (
    <div className="space-y-4">
      <form className="space-y-3" onSubmit={previewBills}>
        <fieldset className="grid gap-3 sm:grid-cols-3" disabled={busy} onChange={resetReview}>
          <FormField id="bill-batch-period" label="Billing month">
            <Input id="bill-batch-period" name="period" type="month" placeholder="YYYY-MM" pattern="[0-9]{4}-(0[1-9]|1[0-2])" required />
          </FormField>
          <FormField id="bill-batch-price" label="Unit price">
            <Input id="bill-batch-price" name="unitPrice" type="number" step="0.01" min="0.01" required />
          </FormField>
          <FormField id="bill-batch-due" label="Due date">
            <Input id="bill-batch-due" name="dueDate" type="date" required />
          </FormField>
        </fieldset>
        <Button type="submit" variant="outline" disabled={busy}>
          {preview.isPending ? 'Preparing preview…' : 'Preview bills'}
        </Button>
      </form>

      {error && <p role="alert" className="text-destructive">{errorMessage(error)}</p>}
      {issue.data && <p role="status">{issue.data.data.issued.length} bills issued.</p>}

      {rows && (
        <>
          <p role="status">{ready} ready to issue · {rows.length - ready} skipped</p>
          {rows.length > 0 && (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    {['Meter', 'Opening reading', 'Current reading', 'Usage', 'Amount or reason'].map((label) => (
                      <th key={label} scope="col" className="px-3 py-2 font-medium">{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.meterId} className="border-t align-top">
                      <th scope="row" className="px-3 py-2 font-medium">
                        {row.meterNumber}
                        <span className="block font-normal text-muted-foreground">{row.memberName}</span>
                      </th>
                      {[row.opening, row.current].map((reading, index) => (
                        <td key={index} className="whitespace-nowrap px-3 py-2 tabular-nums">
                          {reading ? (
                            <>
                              {reading.reading}
                              <span className="block text-xs text-muted-foreground">{readingDate.format(new Date(reading.date))}</span>
                            </>
                          ) : '—'}
                        </td>
                      ))}
                      <td className="px-3 py-2 tabular-nums">{row.status === 'READY' ? row.usage : '—'}</td>
                      <td className="px-3 py-2 tabular-nums">{row.status === 'READY' ? row.amount : row.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Button
            type="button"
            disabled={!ready || !input || busy || issue.isError}
            onClick={() => {
              if (input && preview.data) {
                issue.mutate({ ...input, previewToken: preview.data.data.previewToken })
              }
            }}
          >
            {issue.isPending ? 'Issuing bills…' : `Issue ${ready} ${ready === 1 ? 'bill' : 'bills'}`}
          </Button>
        </>
      )}
    </div>
  )
}
