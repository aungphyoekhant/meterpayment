import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Mail, Phone, ShieldCheck, UserRound } from 'lucide-react'

import { usersService } from '@/services/users.service'
import { coursesService } from '@/services/courses.service'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { errorMessage } from '@/services/api-error'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StatusBadge } from '@/components/status-badge'

export function ManagedUserDetailPage({ id }: { id: number }) {
  const navigate = useNavigate()
  const [courseId, setCourseId] = useState('')
  const [paymentRef, setPaymentRef] = useState('')
  const [assignError, setAssignError] = useState<string | null>(null)
  const query = useQuery({ queryKey: ['managed-user', id], queryFn: () => usersService.get(id) })
  const courses = useQuery({ queryKey: ['courses', 'assignable'], queryFn: () => coursesService.list('ACTIVE'), enabled: true })
  const assign = useApiMutation({ mutationFn: () => coursesService.assign(Number(courseId), id, paymentRef.trim()), successMessage: 'Course assigned', invalidate: [['course-enrollments'], ['courses']], onError: (reason) => setAssignError(errorMessage(reason)) })
  const user = query.data?.data
  if (query.isLoading) return <Card><CardContent className="p-6 text-sm text-muted-foreground">Loading user…</CardContent></Card>
  if (query.isError || !user) return <Card className="border-destructive/30"><CardContent className="p-6 text-sm text-destructive">User could not be loaded. <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button></CardContent></Card>
  return <div className="space-y-6"><Card className="overflow-hidden rounded-2xl border-primary/20 bg-gradient-to-br from-primary/[0.12] via-card to-card"><CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"><div className="flex items-center gap-4"><div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><UserRound className="size-7" /></div><div><p className="text-xl font-semibold">{user.name}</p><p className="text-sm text-muted-foreground">{user.email}</p><div className="mt-2 flex flex-wrap gap-2"><span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">{user.role === 'MEMBER' ? 'CUSTOMER / MEMBER' : user.role}</span><StatusBadge status={user.status} /></div></div></div><Button asChild variant="outline"><Link to="/users"><ArrowLeft className="size-4" />Back to users</Link></Button></CardContent></Card><div className="grid gap-4 sm:grid-cols-2"><Card className="rounded-2xl"><CardHeader><CardTitle>Contact</CardTitle><CardDescription>Details used for account access.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="flex items-center gap-3"><Mail className="size-4 text-primary" /><span className="break-all text-sm">{user.email}</span></div><div className="flex items-center gap-3"><Phone className="size-4 text-primary" /><span className="text-sm">{user.phone ?? 'No phone number'}</span></div></CardContent></Card><Card className="rounded-2xl"><CardHeader><CardTitle>NFC eligibility</CardTitle></CardHeader><CardContent className="flex items-start gap-3"><ShieldCheck className="mt-0.5 size-5 text-emerald-600" /><p className="text-sm text-muted-foreground">{user.role === 'EMPLOYEE' ? 'This user can receive an Employee NFC card and appear in attendance workflows.' : user.role === 'MEMBER' ? 'This user can receive a Customer NFC card for payment workflows.' : 'This role is intended for operational counter workflows.'}</p></CardContent></Card></div>{user.role === 'EMPLOYEE' ? <Card className="rounded-2xl"><CardHeader><CardTitle>Assign course</CardTitle><CardDescription>Use this after verifying the employee payment reference.</CardDescription></CardHeader><CardContent className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"><label className="flex flex-col gap-1 text-sm font-medium">Course<select className="h-9 w-full rounded-lg border bg-background px-3 text-sm" value={courseId} onChange={(event) => setCourseId(event.target.value)}><option value="">Select active course</option>{(courses.data?.data ?? []).map((course) => <option key={course.id} value={course.id}>{course.title} · {course.fee}</option>)}</select></label><label className="flex flex-col gap-1 text-sm font-medium">Payment reference<Input value={paymentRef} onChange={(event) => setPaymentRef(event.target.value)} placeholder="Receipt number" /></label><Button className="w-full sm:w-auto" disabled={!courseId || !paymentRef.trim() || assign.isPending} onClick={() => { setAssignError(null); assign.mutate() }}>Assign course</Button>{assignError ? <p className="text-sm text-destructive sm:col-span-3">{assignError}</p> : null}</CardContent></Card> : null}<div className="flex justify-end"><Button onClick={() => void navigate({ to: '/nfc/new' })}>Create NFC card for this user</Button></div></div>
}
