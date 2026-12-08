import { NfcCardFace } from '@/features/nfc/nfc-card-face'
import { useQuery } from '@tanstack/react-query'
import { CalendarCheck, Clock3, LogOut, RefreshCw, Nfc } from 'lucide-react'

import { attendanceService } from '@/services/attendance.service'
import { getUser, clearSession } from '@/features/auth/session'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/status-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { nfcService } from '@/services/nfc.service'

export function EmployeeAttendancePage() {
  const user = getUser()
  const sessions = useQuery({ queryKey: ['attendance', 'me'], queryFn: () => attendanceService.listMine({ limit: 100 }), staleTime: 30_000 })
  const rows = sessions.data?.data.data ?? []
  const open = rows.filter((row) => row.status === 'OPEN').length
  const card = useQuery({ queryKey: ['nfc-card', 'me'], queryFn: nfcService.myEmployeeCard })
  const cardQr = useQuery({ queryKey: ['nfc-card-qr', 'me'], queryFn: nfcService.myEmployeeCardQr, enabled: Boolean(card.data?.data) })

  return <div className="space-y-6">
    <Card className="overflow-hidden rounded-2xl border-primary/20 bg-gradient-to-br from-primary/[0.12] via-card to-card"><CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"><div><div className="mb-2 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary"><CalendarCheck className="size-3.5" /> Employee workspace</div><CardTitle className="text-2xl">My attendance</CardTitle><CardDescription className="mt-1">Review your check-in and check-out sessions recorded by the attendance reader.</CardDescription></div><Button variant="outline" onClick={() => void sessions.refetch()} disabled={sessions.isFetching}><RefreshCw className={sessions.isFetching ? 'size-4 animate-spin' : 'size-4'} />Refresh</Button></CardContent></Card>
    <div className="grid gap-3 sm:grid-cols-2"><Card className="rounded-2xl"><CardContent className="flex items-center justify-between p-4"><div><p className="text-sm text-muted-foreground">Sessions shown</p><p className="mt-1 text-2xl font-semibold">{sessions.isLoading ? '—' : rows.length}</p></div><CalendarCheck className="size-5 text-primary" /></CardContent></Card><Card className="rounded-2xl"><CardContent className="flex items-center justify-between p-4"><div><p className="text-sm text-muted-foreground">Open session</p><p className="mt-1 text-2xl font-semibold">{sessions.isLoading ? '—' : open}</p></div><Clock3 className="size-5 text-amber-600" /></CardContent></Card></div>
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Nfc className="size-5 text-primary" />My employee NFC card</CardTitle>
        <CardDescription>Use your assigned card or QR code at an attendance reader.</CardDescription>
      </CardHeader>
      <CardContent>
        {card.isLoading ? <Skeleton className="h-52 w-full max-w-sm" /> : card.data?.data ? (
          <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,24rem)_auto]">
            <NfcCardFace cardType="EMPLOYEE" cardIdentifier={card.data.data.cardIdentifier} holderName={card.data.data.userName} status={card.data.data.status} />
            <div className="w-fit space-y-2 rounded-xl border bg-card p-3">
              <p className="text-sm font-medium">Attendance QR</p>
              {cardQr.data?.data?.dataUrl ? (
                <img src={cardQr.data.data.dataUrl} alt="Employee attendance QR code" className="size-32 rounded-md bg-white p-1" />
              ) : (
                <p className="text-sm text-muted-foreground">{cardQr.isLoading ? 'Loading QR code…' : 'QR code unavailable'}</p>
              )}
            </div>
          </div>
        ) : <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No employee NFC card has been assigned yet. Ask your owner to create one.</p>}
      </CardContent>
    </Card>
    <Card className="rounded-2xl"><CardHeader><CardTitle>Attendance history</CardTitle><CardDescription>{user?.email ?? 'Employee account'} · Your manager controls corrections.</CardDescription></CardHeader><CardContent>{sessions.isLoading ? <Skeleton className="h-28 w-full" /> : sessions.isError ? <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">Could not load your attendance history. <Button size="sm" variant="outline" className="ml-2" onClick={() => void sessions.refetch()}>Retry</Button></div> : rows.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No attendance sessions have been recorded yet. Tap your employee card at an attendance reader.</p> : <div className="space-y-2">{rows.map((row) => <div key={row.id} className="flex flex-col gap-3 rounded-xl border bg-muted/10 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-medium">{row.workDate}</p><p className="text-sm text-muted-foreground">{new Date(row.checkInAt).toLocaleTimeString()} → {row.checkOutAt ? new Date(row.checkOutAt).toLocaleTimeString() : 'Still open'} · {row.deviceCode}</p></div><StatusBadge status={row.status} /></div>)}</div>}</CardContent></Card>
    <div className="flex justify-end"><Button variant="outline" onClick={() => { clearSession(); window.location.assign('/login') }}><LogOut className="size-4" />Sign out</Button></div>
  </div>
}
