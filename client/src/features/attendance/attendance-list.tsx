import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { CalendarDays, Clock3, QrCode, ScanLine, Users } from 'lucide-react'

import { attendanceService } from '@/services/attendance.service'
import { nfcService } from '@/services/nfc.service'
import { devicesService } from '@/services/devices.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmButton } from '@/components/confirm-button'
import type { AttendanceSession } from '@/types'

const workDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' })
const formatTime = (value: string) => new Date(value).toLocaleTimeString(undefined, {
  timeZone: 'Asia/Yangon',
  hour: 'numeric',
  minute: '2-digit',
})
const fieldClass = 'h-11 w-full min-w-0 rounded-xl border bg-card px-3 text-sm'

export function AttendanceList() {
  const [workDate, setWorkDate] = useState(workDay)
  const [from, setFrom] = useState(workDay)
  const [to, setTo] = useState(workDay)
  const [cardPublicId, setCardPublicId] = useState('')
  const [deviceId, setDeviceId] = useState('')
  const [scanMessage, setScanMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [selectedCardId, setSelectedCardId] = useState('')
  const sessions = useQuery({
    queryKey: ['attendance', { workDate }],
    queryFn: () => attendanceService.list({ limit: 100, workDate: workDate || undefined }),
  })
  const report = useQuery({
    queryKey: ['attendance-report', { from, to }],
    queryFn: () => attendanceService.report(from, to),
    enabled: Boolean(from && to && from <= to),
  })
  const cards = useQuery({
    queryKey: ['nfc-cards', 'employee-cards'],
    queryFn: () => nfcService.listCards({ limit: 100 }),
    staleTime: 30_000,
  })
  const devices = useQuery({
    queryKey: ['devices', 'attendance'],
    queryFn: () => devicesService.list({ limit: 100 }),
    staleTime: 60_000,
  })
  const employeeCards = (cards.data?.data.data ?? []).filter((card) => card.cardType === 'EMPLOYEE')
  const attendanceDevices = (devices.data?.data.data ?? []).filter((device) => device.deviceType === 'ATTENDANCE' && device.status === 'ACTIVE')
  const selectedCard = employeeCards.find((card) => String(card.id) === selectedCardId)
  const qr = useQuery({
    queryKey: ['nfc-card-qr', selectedCard?.id],
    queryFn: () => nfcService.qrCode(selectedCard!.id),
    enabled: Boolean(selectedCard),
    staleTime: 5 * 60_000,
  })

  const rows = sessions.data?.data.data ?? []
  const columns: DataTableColumn<AttendanceSession>[] = [
    { key: 'employeeName', header: 'Employee', searchText: (row) => `${row.employeeName} ${row.userId}`, sortValue: (row) => row.employeeName, cell: (row) => <span className="font-medium">{row.employeeName}</span> },
    { key: 'workDate', header: 'Date', sortValue: (row) => row.workDate, cell: (row) => row.workDate },
    { key: 'checkInAt', header: 'Check in', sortValue: (row) => row.checkInAt, cell: (row) => formatTime(row.checkInAt) },
    { key: 'checkOutAt', header: 'Check out', cell: (row) => row.checkOutAt ? formatTime(row.checkOutAt) : '—' },
    { key: 'deviceCode', header: 'Reader', searchText: (row) => row.deviceCode, cell: (row) => row.deviceCode },
    { key: 'status', header: 'Status', cell: (row) => <StatusBadge status={row.status} /> },
    { key: 'actions', header: 'Actions', align: 'right', cell: (row) => <div className="flex justify-end gap-2"><Button size="sm" variant="outline" asChild><Link to="/attendance/$id/edit" params={{ id: String(row.id) }}>Edit</Link></Button><ConfirmButton pending={remove.isPending} title={`Delete attendance for ${row.employeeName}?`} description="This removes the attendance session from the report." onConfirm={() => remove.mutate(row.id)}>Delete</ConfirmButton></div> },
  ]
  const reportData = report.data?.data
  const openSessions = rows.filter((row) => row.status === 'OPEN').length

  const qrScan = useApiMutation({
    mutationFn: () => attendanceService.scanQr({ cardPublicId: cardPublicId.trim(), deviceId: Number(deviceId), requestId: crypto.randomUUID() }),
    successMessage: 'QR attendance recorded',
    invalidate: [['attendance'], ['attendance-report']],
    onSuccess: (response) => {
      setScanMessage({ text: `${response.data.employee.displayName} ${response.data.action === 'CHECK_IN' ? 'checked in' : 'checked out'} at ${formatTime(response.data.checkOutAt ?? response.data.checkInAt)} Yangon time.`, error: false })
      setWorkDate(response.data.workDate)
      setCardPublicId('')
      setSelectedCardId('')
    },
    onError: (reason) => setScanMessage({ text: errorMessage(reason), error: true }),
  })

  const remove = useApiMutation({
    mutationFn: (id: number) => attendanceService.remove(id),
    successMessage: 'Attendance deleted',
    invalidate: [['attendance'], ['attendance-report']],
  })

  return (
    <div className="space-y-6">
      <section aria-labelledby="record-attendance" className="dashboard-hero rounded-3xl p-4 text-white sm:p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10"><ScanLine aria-hidden="true" className="size-5 text-emerald-100" /></span>
          <div>
            <h2 id="record-attendance" className="text-xl font-semibold">Record attendance</h2>
            <p className="text-sm text-emerald-100">Enter the employee card’s QR UUID and select an active reader.</p>
          </div>
        </div>
        <form className="grid gap-3 rounded-2xl bg-card p-4 text-card-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end" onSubmit={(event) => {
          event.preventDefault()
          if (qrScan.isPending || !cardPublicId.trim() || !attendanceDevices.some((device) => String(device.id) === deviceId)) return
          setScanMessage(null)
          qrScan.mutate()
        }}>
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">Employee QR UUID
            <Input className="h-11 rounded-xl" value={cardPublicId} onChange={(event) => setCardPublicId(event.target.value)} autoCapitalize="none" spellCheck={false} required />
          </label>
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">Attendance reader
            <select className={fieldClass} value={deviceId} onChange={(event) => setDeviceId(event.target.value)} disabled={devices.isPending || devices.isError || !attendanceDevices.length} required>
              <option value="">{devices.isPending ? 'Loading readers…' : 'Select active reader'}</option>
              {attendanceDevices.map((device) => <option key={device.id} value={device.id}>{device.name} · {device.deviceCode}</option>)}
            </select>
          </label>
          <Button className="h-11 px-5" type="submit" disabled={qrScan.isPending || devices.isError || !attendanceDevices.some((device) => String(device.id) === deviceId) || !cardPublicId.trim()}>
            <ScanLine aria-hidden="true" /> {qrScan.isPending ? 'Recording…' : 'Record attendance'}
          </Button>
        </form>
        {scanMessage ? <p role={scanMessage.error ? 'alert' : 'status'} className="mt-3 rounded-xl bg-card px-4 py-3 text-sm text-card-foreground">{scanMessage.text}</p> : null}
        {devices.isError ? <Button variant="outline" className="mt-3 text-foreground" onClick={() => void devices.refetch()}>Retry loading readers</Button> : null}
        {devices.isSuccess && !attendanceDevices.length ? <p className="mt-3 text-sm text-emerald-100">Register and activate an attendance reader to record scans.</p> : null}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><QrCode aria-hidden="true" className="size-5 text-primary" /> Employee QR card</CardTitle>
            <CardDescription>Select a card to display its QR code and fill in the scan form.</CardDescription>
          </CardHeader>
          <CardContent className="grid min-w-0 gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start">
            <div className="grid size-36 place-items-center rounded-xl border bg-white p-2 text-center text-xs text-muted-foreground">
              {qr.data?.data.dataUrl
                ? <img src={qr.data.data.dataUrl} alt={`Attendance QR for ${selectedCard?.userName ?? 'employee'}`} className="size-full object-contain" />
                : qr.isError ? <Button variant="outline" onClick={() => void qr.refetch()}>Retry QR</Button> : <span>{qr.isLoading ? 'Loading QR…' : 'Select a card'}</span>}
            </div>
            <div className="min-w-0 space-y-3">
              <label className="grid gap-1.5 text-sm font-medium">Employee card
                <select className={fieldClass} value={selectedCardId} disabled={cards.isPending || cards.isError || !employeeCards.length} onChange={(event) => {
                  const id = event.target.value
                  setSelectedCardId(id)
                  setCardPublicId(employeeCards.find((card) => String(card.id) === id)?.publicId ?? '')
                }}>
                  <option value="">{cards.isPending ? 'Loading cards…' : 'Select a card'}</option>
                  {employeeCards.map((card) => <option key={card.id} value={card.id}>{card.userName} · {card.cardIdentifier}</option>)}
                </select>
              </label>
              {cards.isError ? <Button variant="outline" onClick={() => void cards.refetch()}>Retry loading cards</Button> : null}
              {cards.isSuccess && !employeeCards.length ? <p className="text-sm text-muted-foreground">No employee cards available.</p> : null}
              {selectedCard ? <p className="break-all font-mono text-xs text-muted-foreground">{selectedCard.publicId}</p> : null}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><CalendarDays aria-hidden="true" className="size-5 text-primary" /> Attendance report</CardTitle>
            <CardDescription>Session and employee totals for the selected date range.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1.5 text-sm font-medium">From<Input className="h-11 rounded-xl" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
              <label className="grid min-w-0 gap-1.5 text-sm font-medium">To<Input className="h-11 rounded-xl" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
            </div>
            {!from || !to || from > to ? <p className="text-sm text-muted-foreground">Choose a start date on or before the end date.</p> : report.isError ? (
              <Button variant="outline" onClick={() => void report.refetch()}>Retry report</Button>
            ) : (
              <dl className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-muted/70 p-3"><dt className="text-sm text-muted-foreground">Sessions</dt><dd className="text-2xl font-semibold tabular-nums">{reportData?.totalSessions ?? '—'}</dd></div>
                <div className="rounded-xl bg-muted/70 p-3"><dt className="flex items-center gap-1.5 text-sm text-muted-foreground"><Users aria-hidden="true" className="size-4" /> Employees</dt><dd className="text-2xl font-semibold tabular-nums">{reportData?.employees.length ?? '—'}</dd></div>
              </dl>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Clock3 aria-hidden="true" className="size-5 text-primary" /> Attendance sessions</CardTitle>
          <CardDescription>
            {sessions.isSuccess ? `${sessions.data.data.meta.total} sessions · ${openSessions} open${sessions.data.data.meta.hasNextPage ? ' in the loaded results' : ''} · ` : ''}
            Times shown in Yangon time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} isLoading={sessions.isLoading} error={sessions.error} onRetry={() => void sessions.refetch()} hasMoreOnServer={sessions.data?.data.meta.hasNextPage} searchPlaceholder="Search employee or reader…" toolbar={
            <label className="flex flex-wrap items-center gap-2 text-sm font-medium">Session date
              <Input className="h-9 w-auto rounded-lg" type="date" value={workDate} onChange={(event) => setWorkDate(event.target.value)} />
            </label>
          } empty={<EmptyState title="No attendance sessions" description="Try a different date or search." />} />
        </CardContent>
      </Card>
    </div>
  )
}
