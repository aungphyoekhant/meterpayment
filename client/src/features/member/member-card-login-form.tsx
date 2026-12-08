import { useState, type FormEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Nfc } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { errorMessage } from '@/services/api-error'
import { metersService } from '@/services/meters.service'
import { saveMemberMeter } from './session'

export function MemberCardLoginForm({ connecting = false }: { connecting?: boolean }) {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const login = useApiMutation({
    mutationFn: connecting ? metersService.connectMemberCard : metersService.memberCardLogin,
    onSuccess: (response) => {
      saveMemberMeter(response.data)
      if (connecting) {
        window.location.reload()
        return
      }
      void navigate({ to: '/member' })
    },
    onError: (reason) => setError(errorMessage(reason)),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (login.isPending) return
    const fields = new FormData(event.currentTarget)
    setError(null)
    login.mutate({
      cardIdentifier: String(fields.get('cardIdentifier')).trim(),
      email: String(fields.get('email')).trim(),
      password: String(fields.get('password')),
    })
  }

  return (
    <Card className="w-full rounded-2xl">
      <CardHeader>
        <Nfc aria-hidden="true" className="mb-2 size-6 text-primary" />
        <CardTitle>{connecting ? 'Connect NFC card' : 'Sign in with your NFC card'}</CardTitle>
        <CardDescription>{connecting
          ? 'Enter the card ID, email, and password for the NFC card assigned to this meter.'
          : 'Use the card ID and the email and password registered with the office.'}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          {error ? <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
          <label className="grid gap-1.5 text-sm font-medium">
            NFC card ID
            <Input className="h-11" name="cardIdentifier" autoCapitalize="none" spellCheck={false} maxLength={128} required />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Email
            <Input className="h-11" name="email" type="email" autoComplete="username" maxLength={254} required />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Password
            <Input className="h-11" name="password" type="password" autoComplete="current-password" maxLength={72} required />
          </label>
          <Button type="submit" className="h-11 w-full" disabled={login.isPending}>
            {connecting
              ? login.isPending ? 'Connecting…' : 'Connect wallet'
              : login.isPending ? 'Signing in…' : 'Open meter dashboard'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
