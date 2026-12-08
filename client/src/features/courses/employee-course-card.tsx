import { ArrowUpRight, BookOpen, CalendarDays, CreditCard } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { Course, CourseEnrollment } from '@/types'

const statusLabels = {
  ACTIVE: { label: 'Enrolled', className: 'bg-emerald-100 text-emerald-950' },
  PENDING_PAYMENT: { label: 'Payment pending', className: 'bg-amber-100 text-amber-950' },
  REJECTED: { label: 'Rejected', className: 'bg-rose-100 text-rose-950' },
  OPEN: { label: 'Open for enrollment', className: 'bg-card text-foreground' },
}

const courseDate = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeZone: 'Asia/Yangon',
})

export function EmployeeCourseCard({ course, status, busy, submitting, onJoin }: {
  course: Course
  status?: CourseEnrollment['status']
  busy: boolean
  submitting: boolean
  onJoin: () => void
}) {
  const badge = statusLabels[status ?? 'OPEN']
  const start = courseDate.format(new Date(course.startDate))
  const end = courseDate.format(new Date(course.endDate))
  const canJoin = !status || status === 'REJECTED'

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-3xl border bg-card">
      <header className="relative isolate overflow-hidden border-b bg-[#e8f2eb] p-5">
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -right-16 -z-10 size-56 rounded-full border border-primary/15 ring-20 ring-primary/5" />
        <div className="flex flex-wrap items-start justify-between gap-2">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-primary/15 bg-card text-primary">
            <BookOpen aria-hidden="true" className="size-5" />
          </span>
          <span className={`rounded-full border border-black/5 px-2.5 py-1 text-xs font-medium ${badge.className}`}>{badge.label}</span>
        </div>
        <h3 className="mt-4 wrap-anywhere text-xl font-semibold leading-tight tracking-tight text-foreground">{course.title}</h3>
      </header>

      <div className="flex flex-1 flex-col gap-4 p-5">
        {course.description ? <p className="wrap-anywhere text-sm leading-relaxed text-muted-foreground">{course.description}</p> : null}
        <p className="mt-auto flex items-start gap-2 rounded-xl bg-muted/70 p-3 text-sm">
          <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>{start === end ? start : `${start} – ${end}`}</span>
        </p>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t p-5">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Course fee</p>
          <p className="mt-1 wrap-anywhere text-2xl font-semibold tracking-tight tabular-nums">
            {Number(course.fee).toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="text-xs tracking-normal">MMK</span>
          </p>
        </div>
        {canJoin ? (
          <Button type="button" className="h-11 px-4" disabled={busy} onClick={onJoin}>
            <CreditCard aria-hidden="true" /> {submitting ? 'Sending…' : status === 'REJECTED' ? 'Try again' : 'Join course'}
            <ArrowUpRight aria-hidden="true" />
          </Button>
        ) : null}
      </footer>
    </article>
  )
}
