import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { nfcService } from '@/services/nfc.service'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmButton } from '@/components/confirm-button'
import type { NfcCard } from '@/types'
import { NfcCardFace } from './nfc-card-face'


export function NfcCardsList() {
  const query = useQuery({
    queryKey: ['nfc-cards'],
    queryFn: () => nfcService.listCards({ limit: 100 }),
    staleTime: 30_000,
  })

  const status = useApiMutation({
    mutationFn: ({ id, nextStatus }: { id: number; nextStatus: 'ACTIVE' | 'BLOCKED' }) =>
      nfcService.updateCardStatus(id, nextStatus),
    successMessage: 'Card status updated',
    invalidate: [['nfc-cards'], ['nfc-card'], ['meters', 'detail']],
  })

  const remove = useApiMutation({
    mutationFn: (id: number) => nfcService.deleteCard(id),
    successMessage: 'NFC card deleted',
    invalidate: [['nfc-cards'], ['meters', 'detail']],
  })

  const cards = query.data?.data.data ?? []
  const [previewIndex, setPreviewIndex] = useState(0)
  const previewCard = cards.length ? cards[Math.min(previewIndex, cards.length - 1)] : undefined
  const columns: DataTableColumn<NfcCard>[] = [
    {
      key: 'cardIdentifier', header: 'Card', searchText: (card) => card.cardIdentifier,
      sortValue: (card) => card.cardIdentifier, cell: (card) => <span className="font-medium">{card.cardIdentifier}</span>,
    },
    { key: 'type', header: 'Type', searchText: (card) => card.cardType, sortValue: (card) => card.cardType, cell: (card) => <span className={`rounded-full px-2 py-1 text-xs font-medium ${card.cardType === 'EMPLOYEE' ? 'bg-muted text-foreground' : 'bg-teal-100 text-teal-900'}`}>{card.cardType}</span> },
    { key: 'user', header: 'Assigned user', searchText: (card) => `${card.userName} ${card.userId}`, sortValue: (card) => card.userName, cell: (card) => <span>{card.userName} <span className="text-muted-foreground">#{card.userId}</span></span> },
    { key: 'lastUsedAt', header: 'Last used', sortValue: (card) => card.lastUsedAt ?? '', cell: (card) => card.lastUsedAt ? new Date(card.lastUsedAt).toLocaleString() : 'Never' },
    {
      key: 'meter', header: 'Linked meter',
      searchText: (card) => card.meterId == null ? '' : String(card.meterId),
      cell: (card) => card.meterId == null ? '—' : (
        <Link to="/meters/$id" params={{ id: String(card.meterId) }} className="text-primary underline underline-offset-4">#{card.meterId}</Link>
      ),
    },
    { key: 'status', header: 'Status', sortValue: (card) => card.status, cell: (card) => <StatusBadge status={card.status} /> },
    {
      key: 'actions', header: 'Actions', align: 'right',
      cell: (card) => (
        <div className="flex justify-end gap-2">
          <Button asChild size="sm" variant="outline"><Link to="/nfc/cards/$id/edit" params={{ id: String(card.id) }}>Edit</Link></Button>
          <Button size="sm" variant="outline" disabled={status.isPending} onClick={() => status.mutate({ id: card.id, nextStatus: card.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE' })}>{card.status === 'ACTIVE' ? 'Block' : 'Activate'}</Button>
          <ConfirmButton pending={remove.isPending} title={`Delete ${card.cardIdentifier}?`} description="This removes the card from active NFC workflows. The action cannot be undone from this page." onConfirm={() => remove.mutate(card.id)}>Delete</ConfirmButton>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <Card className="border-primary/20 bg-primary/[0.03]">
        <CardContent className="grid gap-6 p-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)] lg:items-center">
          <div className="space-y-3">
            <NfcCardFace cardIdentifier={previewCard?.cardIdentifier} cardType={previewCard?.cardType} holderName={previewCard?.userName} status={previewCard?.status ?? 'Preview'} />
            {cards.length > 1 ? (
              <div className="flex max-w-sm items-center justify-between">
                <Button type="button" variant="outline" aria-label="Previous NFC card" disabled={previewIndex === 0} onClick={() => setPreviewIndex((index) => Math.max(0, index - 1))}><ChevronLeft /></Button>
                <p aria-live="polite" className="text-xs text-muted-foreground">Card {Math.min(previewIndex + 1, cards.length)} of {cards.length}</p>
                <Button type="button" variant="outline" aria-label="Next NFC card" disabled={previewIndex >= cards.length - 1} onClick={() => setPreviewIndex((index) => Math.min(cards.length - 1, index + 1))}><ChevronRight /></Button>
              </div>
            ) : null}
          </div>
          <div className="space-y-3">
            <div>
              <CardTitle>NFC card preview</CardTitle>
              <CardDescription className="mt-1">Preview customer payment cards and employee attendance cards.</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild><Link to="/nfc/new">Create NFC card</Link></Button>
              <Button asChild variant="outline"><Link to="/nfc/payments">Open card payment</Link></Button>
              <Button asChild variant="outline"><Link to="/attendance">View attendance</Link></Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={cards}
        rowKey={(card) => card.id}
        isLoading={query.isLoading}
        error={query.isError ? query.error : undefined}
        onRetry={() => void query.refetch()}
        searchPlaceholder="Search card or assigned user…"
        empty={<EmptyState title="No NFC cards" description="Create the first customer or employee card to start using reader workflows." action={<Button asChild><Link to="/nfc/new">Create NFC card</Link></Button>} />}
      />
    </div>
  )
}
