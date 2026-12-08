import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowUpRight, Check, Copy, IdCard, Mail, ShieldCheck, UserRound, Wallet } from 'lucide-react'
import { useState } from 'react'

import { getUser } from '@/features/auth/session'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'

const accessLabels = {
  OWNER: 'Owner',
  EMPLOYEE: 'Employee',
  CASHIER: 'Cashier',
  MEMBER: 'Member',
}

function Profile() {
  const user = getUser()
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const accountLabel = user?.email.split('@')[0] || 'Your account'
  const accessLabel = user ? accessLabels[user.role] : 'Unavailable'

  async function copyId() {
    if (!user?.id) return
    try {
      await navigator.clipboard.writeText(String(user.id))
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="gap-0 rounded-3xl p-0">
          <CardHeader className="relative isolate overflow-hidden rounded-none border-b bg-[#e8f2eb] p-5 sm:p-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 -z-10 size-56 rounded-full border border-primary/15 ring-20 ring-primary/5" />
            <div className="flex min-w-0 items-center gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-primary/15 bg-card text-primary">
                <UserRound aria-hidden="true" className="size-6" />
              </span>
              <div className="min-w-0">
                <h2 className="wrap-anywhere text-2xl font-semibold tracking-tight text-foreground">{accountLabel}</h2>
                <p className="mt-1 text-sm text-muted-foreground">Workspace account</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 sm:p-7">
            <dl className="divide-y">
              <div className="flex items-start gap-3 pb-4">
                <Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">Email address</dt>
                  <dd className="mt-1 wrap-anywhere font-medium">{user?.email ?? 'Unavailable'}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3 py-4">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <dt className="text-xs text-muted-foreground">Access role</dt>
                  <dd className="mt-1"><Badge variant="secondary">{accessLabel}</Badge></dd>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                <div className="flex items-start gap-3">
                  <IdCard aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                  <div>
                    <dt className="text-xs text-muted-foreground">Account ID</dt>
                    <dd className="mt-1 font-mono font-medium tabular-nums">{user?.id ?? 'Unavailable'}</dd>
                  </div>
                </div>
                <Button type="button" variant="outline" className="h-10" onClick={() => void copyId()} disabled={!user?.id}>
                  {copyStatus === 'copied' ? <><Check aria-hidden="true" /> Copied</> : <><Copy aria-hidden="true" /> Copy ID</>}
                </Button>
              </div>
            </dl>
            <p className="sr-only" role="status">{copyStatus === 'copied' ? 'Account ID copied.' : ''}</p>
            {copyStatus === 'error' ? <p role="alert" className="mt-3 text-sm text-destructive">Couldn’t copy the ID. Select it above to copy it manually.</p> : null}
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground"><Wallet aria-hidden="true" className="size-5 text-primary" /> My card wallet</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Check your NFC card balance, request a top-up, or review past requests.</p>
            <Button asChild variant="outline" className="h-10"><Link to="/wallet">Open wallet <ArrowUpRight aria-hidden="true" /></Link></Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export const Route = createFileRoute('/(app)/_layout/profile')({
  component: Profile,
  head: () => ({ meta: [{ title: 'Profile · Meter Payment' }] }),
})
