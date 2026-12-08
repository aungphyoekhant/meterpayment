import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'

import { nfcService, type UpdateNfcCardInput } from '@/services/nfc.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { NfcCardFace } from './nfc-card-face'
import { getUser } from '@/features/auth/session'
import type { NfcCardType } from '@/types'

const CARD_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCardId = () => {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => CARD_ID_ALPHABET[byte % CARD_ID_ALPHABET.length]).join('')
}
const isCardId = (value: string) => /^[A-Z0-9]{16}$/.test(value)
const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

export function NfcCardFormPage({ cardId, forWallet = false }: { cardId?: number; forWallet?: boolean }) {
  const navigate = useNavigate()
  const editing = cardId !== undefined
  const [cardIdentifier, setCardIdentifier] = useState(() => (editing ? '' : newCardId()))
  const [qrIdMode, setQrIdMode] = useState<'AUTO' | 'MANUAL'>('AUTO')
  const [publicId, setPublicId] = useState('')
  const [cardType, setCardType] = useState<NfcCardType>('CUSTOMER')
  const [userId, setUserId] = useState(() => {
    const user = getUser()
    return forWallet && user?.role === 'OWNER' ? String(user.id) : ''
  })
  const [meterId, setMeterId] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [error, setError] = useState<string | null>(null)

  const card = useQuery({
    queryKey: ['nfc-card', cardId],
    queryFn: () => nfcService.getCard(cardId!),
    enabled: editing,
  })
  const holders = useQuery({
    queryKey: ['nfc-card-holders'],
    queryFn: nfcService.listCardHolders,
    staleTime: 60_000,
  })

  const availableHolders = (holders.data?.data ?? []).filter((holder) =>
    cardType === 'EMPLOYEE' ? holder.role === 'EMPLOYEE' : true,
  )
  const employeeHolders = (holders.data?.data ?? []).filter((holder) => holder.role === 'EMPLOYEE')

  useEffect(() => {
    const value = card.data?.data
    if (!value) return
    // oxlint-disable-next-line react/set-state-in-effect -- hydrate the edit form from the API record.
    setCardIdentifier(value.cardIdentifier)
    setCardType(value.cardType)
    setUserId(String(value.userId))
    setMeterId(value.meterId == null ? '' : String(value.meterId))
    setExpiresAt(value.expiresAt ? value.expiresAt.slice(0, 10) : '')
  }, [card.data])

  const save = useApiMutation({
    mutationFn: () => {
      const base = {
        cardIdentifier: cardIdentifier.trim(),
        cardType,
        userId: Number(userId),
      }
      if (editing) {
        const input: UpdateNfcCardInput = {
          ...base,
          meterId: cardType === 'CUSTOMER' && meterId ? Number(meterId) : null,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        }
        return nfcService.updateCard(cardId, input)
      }
      return nfcService.createCard({
        ...base,
        ...(cardType === 'CUSTOMER' && meterId ? { meterId: Number(meterId) } : {}),
        ...(qrIdMode === 'MANUAL' && publicId.trim() ? { publicId: publicId.trim() } : {}),
        ...(expiresAt ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
      })
    },
    successMessage: editing ? 'NFC card updated' : 'NFC card created',
    invalidate: [['nfc-cards'], ['nfc-card', cardId], ['meters', 'detail'], ['card-wallet']],
    onSuccess: () => {
      if (forWallet) void navigate({ to: '/wallet' })
      else void navigate({ to: '/nfc' })
    },
    onError: (reason) => setError(errorMessage(reason)),
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (cardType === 'CUSTOMER' && meterId && (!/^\d+$/.test(meterId) || !Number.isSafeInteger(Number(meterId)) || Number(meterId) < 1)) {
      setError('Enter a valid meter ID from the meter details page.')
      return
    }
    if (!cardIdentifier.trim() || (!editing && !isCardId(cardIdentifier.trim().toUpperCase())) || !Number.isInteger(Number(userId)) || Number(userId) <= 0 || (qrIdMode === 'MANUAL' && !isUuid(publicId.trim()))) {
      setError(qrIdMode === 'MANUAL' ? 'Use a 16-character card ID, a valid UUID for the QR identifier, and an active user.' : 'Use a 16-character card ID and select an active user.')
      return
    }
    setError(null)
    save.mutate()
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <Card className="h-fit min-w-0 rounded-2xl">
        <CardHeader className="px-4 sm:px-6">
          <CardTitle>{editing ? 'Edit NFC card' : 'Create NFC card'}</CardTitle>
          <CardDescription>{editing ? 'Update the assignment or expiry without changing the public QR UUID.' : 'Register a physical card for customer payments or employee attendance.'}</CardDescription>
        </CardHeader>
        <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
          {card.isLoading ? <p className="text-sm text-muted-foreground">Loading card…</p> : <form className="space-y-4" onSubmit={submit}>
            {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
            <label className="flex flex-col gap-1 text-sm font-medium">NFC card ID (16-character code)
              <div className="flex flex-col gap-2 sm:flex-row"><Input className="font-mono text-xs uppercase tracking-[0.12em] sm:flex-1" value={cardIdentifier} onChange={(event) => setCardIdentifier(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16))} placeholder="K7M4Q2X9P8R3T6WA" readOnly={editing} /><Button className="w-full sm:w-auto" type="button" variant="outline" onClick={() => setCardIdentifier(newCardId())} disabled={editing}><RefreshCw className="size-4" />Generate ID</Button></div>
            </label>
            {!editing ? <div className="space-y-2 rounded-xl border bg-muted/20 p-3 sm:p-4">
              <div><p className="text-sm font-medium">QR code identifier</p><p className="text-xs text-muted-foreground">Choose automatic UUID generation or enter the identifier printed on an existing QR card.</p></div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button type="button" variant={qrIdMode === 'AUTO' ? 'default' : 'outline'} className="h-auto justify-start px-3 py-2 text-left" onClick={() => setQrIdMode('AUTO')}><span><span className="block text-sm">Auto-generate</span><span className="block text-xs font-normal opacity-75">Recommended UUID</span></span></Button>
                <Button type="button" variant={qrIdMode === 'MANUAL' ? 'default' : 'outline'} className="h-auto justify-start px-3 py-2 text-left" onClick={() => setQrIdMode('MANUAL')}><span><span className="block text-sm">Manual ID</span><span className="block text-xs font-normal opacity-75">Use an existing UUID</span></span></Button>
              </div>
              {qrIdMode === 'MANUAL' ? <Input value={publicId} onChange={(event) => setPublicId(event.target.value)} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" aria-label="Manual QR identifier" /> : <p className="text-xs text-muted-foreground">A unique UUID will be generated by the backend when the card is created.</p>}
            </div> : null}
            <label className="flex flex-col gap-1 text-sm font-medium">Card holder
              <Select value={userId || undefined} onValueChange={setUserId} disabled={holders.isLoading || holders.isError}>
                <SelectTrigger className="w-full" aria-label="Card holder"><SelectValue placeholder={holders.isError ? 'Could not load active users' : holders.isLoading ? 'Loading active users…' : 'Select an active user'} /></SelectTrigger>
                <SelectContent>{availableHolders.map((holder) => <SelectItem key={holder.id} value={String(holder.id)}>{holder.name} · #{holder.id} · {holder.role}</SelectItem>)}</SelectContent>
              </Select>
            </label>
            <p className="-mt-2 text-xs text-muted-foreground">{cardType === 'EMPLOYEE' ? 'Employee cards can only be assigned to active employee users.' : 'Only active users returned by the API can receive a card.'}</p>
            {cardType === 'CUSTOMER' ? (
              <div className="space-y-1">
                <label htmlFor="card-meter-id" className="text-sm font-medium">Meter ID (optional)</label>
                <Input id="card-meter-id" inputMode="numeric" value={meterId} onChange={(event) => setMeterId(event.target.value.trim())} aria-describedby="card-meter-help" />
                <p id="card-meter-help" className="text-xs text-muted-foreground">Use the ID shown in the meter details. Linking lets the member open that dashboard and use this card for that meter at the counter.</p>
              </div>
            ) : null}
            {holders.isError ? <p className="text-xs text-destructive">Refresh the page after checking your owner session.</p> : null}
            {!holders.isLoading && !holders.isError && cardType === 'EMPLOYEE' && employeeHolders.length === 0 ? <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">No active employee users are registered. Run <code>npm run seed:attendance-example</code> for an example employee, or create a user with role <code>EMPLOYEE</code> before registering this card.</p> : null}
            <label className="flex flex-col gap-1 text-sm font-medium">Card type
              <Select value={cardType} onValueChange={(value) => { const nextType = value as NfcCardType; setCardType(nextType); if (nextType === 'EMPLOYEE' && !employeeHolders.some((holder) => String(holder.id) === userId)) setUserId('') }}>
                <SelectTrigger className="w-full" aria-label="Card type"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="CUSTOMER">Customer</SelectItem><SelectItem value="EMPLOYEE">Employee</SelectItem></SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">Expires at (optional)<Input type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} /></label>
            <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end"><Button className="w-full sm:w-auto" type="button" variant="outline" onClick={() => void navigate({ to: '/nfc' })}>Cancel</Button><Button className="w-full sm:w-auto" type="submit" disabled={save.isPending || holders.isLoading || holders.isError}>{save.isPending ? 'Saving…' : editing ? 'Save changes' : 'Create card'}</Button></div>
          </form>}
        </CardContent>
      </Card>
      <Card className="h-fit min-w-0 rounded-2xl">
        <CardHeader className="px-4 sm:px-6"><CardTitle>Live card preview</CardTitle><CardDescription>The preview updates with the card type, ID, and selected holder.</CardDescription></CardHeader>
        <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
          <NfcCardFace
            cardIdentifier={cardIdentifier || undefined}
            cardType={cardType}
            holderName={availableHolders.find((holder) => String(holder.id) === userId)?.name}
            status={editing ? card.data?.data.status : 'Preview'}
          />
        </CardContent>
      </Card>
    </div>
  )
}
