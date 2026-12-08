import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { BookOpen, Pencil, Plus, QrCode, Trash2 } from 'lucide-react';
import { coursesService } from '@/services/courses.service';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/status-badge';
import { ConfirmButton } from '@/components/confirm-button';
import { useApiMutation } from '@/hooks/use-api-mutation';
import type { Course } from '@/types';

export function CoursesList() {
  const query = useQuery({
    queryKey: ['courses'],
    queryFn: () => coursesService.list(),
  });
  const enrollments = useQuery({
    queryKey: ['course-enrollments'],
    queryFn: coursesService.enrollments,
  });
  const remove = useApiMutation({
    mutationFn: coursesService.remove,
    successMessage: 'Course deleted',
    invalidate: [['courses']],
  });
  const approve = useApiMutation({
    mutationFn: coursesService.approve,
    successMessage: 'Enrollment approved',
    invalidate: [['course-enrollments'], ['courses']],
  });
  const reject = useApiMutation({
    mutationFn: coursesService.reject,
    successMessage: 'Enrollment rejected',
    invalidate: [['course-enrollments']],
  });
  const createQr = useApiMutation({
    mutationFn: coursesService.createAttendanceQr,
    successMessage: 'Course QR created',
    invalidate: [['course-attendance']],
  });
  const courses = query.data?.data ?? [];
  const requests = (enrollments.data?.data ?? []).filter(
    (item) => item.status === 'PENDING_PAYMENT',
  );
  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button asChild>
          <Link to="/courses/new">
            <Plus className="size-4" />
            Create course
          </Link>
        </Button>
      </div>
      {query.isLoading ? (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Loading courses…
          </CardContent>
        </Card>
      ) : courses.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-10 text-center">
            <BookOpen className="size-8 text-muted-foreground" />
            <p className="font-medium">No courses yet</p>
            <p className="text-sm text-muted-foreground">
              Create a course for employees to join.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {courses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              createQr={createQr}
              remove={remove}
            />
          ))}
        </div>
      )}
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>Enrollment payment requests</CardTitle>
          <CardDescription>
            Approve after verifying the employee payment reference.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No pending enrollment requests.
            </p>
          ) : (
            <div className="space-y-2">
              {requests.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border bg-muted/10 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">
                      {item.user?.name ?? `User #${item.userId}`} ·{' '}
                      {item.course.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Payment reference: {item.paymentRef ?? '—'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => approve.mutate(item.id)}
                      disabled={approve.isPending}
                    >
                      Approve payment
                    </Button>
                    <ConfirmButton
                      size="sm"
                      variant="outline"
                      pending={reject.isPending}
                      title="Reject enrollment?"
                      description="The employee can submit another payment reference after rejection."
                      onConfirm={() => reject.mutate(item.id)}
                    >
                      Reject
                    </ConfirmButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CourseCard({
  course,
  createQr,
  remove,
}: {
  course: Course;
  createQr: any;
  remove: any;
}) {
  const attendance = useQuery({
    queryKey: ['course-attendance', course.id],
    queryFn: () => coursesService.attendance(course.id),
  });
  const schedules = useQuery({
    queryKey: ['course-schedules', course.id],
    queryFn: () => coursesService.schedules(course.id),
  });
  const createSchedule = useApiMutation({
    mutationFn: (input: { dayOfWeek: number; startMinute: number; endMinute: number }) =>
      coursesService.createSchedule(course.id, input),
    successMessage: 'Teaching schedule created',
    invalidate: [['course-schedules', course.id]],
  });
  const createScheduleQr = useApiMutation({
    mutationFn: coursesService.createScheduleAttendanceQr,
    successMessage: 'Schedule QR created',
    invalidate: [['course-schedule-attendance']],
  });
  const [dayOfWeek, setDayOfWeek] = useState('1');
  const [scheduleStart, setScheduleStart] = useState('600');
  const [scheduleEnd, setScheduleEnd] = useState('780');
  const [qr, setQr] = useState<{
    dataUrl: string;
    payload: string;
    publicId: string;
    courseId: number;
  } | null>(null);
  const [scheduleQr, setScheduleQr] = useState<any>(null);
  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>{course.title}</CardTitle>
            <CardDescription className="mt-1">
              {course.description}
            </CardDescription>
            <p className="mt-2 text-xs text-muted-foreground">
              {new Date(course.startDate).toLocaleDateString()} –{' '}
              {new Date(course.endDate).toLocaleDateString()}
            </p>
          </div>
          <StatusBadge status={course.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-2xl font-semibold">{course.fee}</p>
            <p className="text-xs text-muted-foreground">
              {course._count?.enrollments ?? 0} active enrollments ·{' '}
              {attendance.data?.data.length ?? 0} attended
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                createQr.mutate(course.id, {
                  onSuccess: (response: any) => setQr(response.data),
                })
              }
            >
              <QrCode className="size-4" />
              Create QR
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/courses/$id/edit" params={{ id: String(course.id) }}>
                <Pencil className="size-4" />
                Edit
              </Link>
            </Button>
            <ConfirmButton
              size="sm"
              variant="destructive"
              pending={remove.isPending}
              title={`Delete ${course.title}?`}
              description="This removes the course from active enrollment."
              onConfirm={() => remove.mutate(course.id)}
            >
              <Trash2 className="size-4" />
              Delete
            </ConfirmButton>
          </div>
        </div>
        {qr ? (
          <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-muted/10 p-3">
            <img
              src={qr.dataUrl}
              alt={`Attendance QR for ${course.title}`}
              className="h-36 w-36 bg-white p-2"
            />
            <div className="min-w-0 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">
                Scan for {course.title}
              </p>
              <p>Course ID: {qr.courseId}</p>
              <p className="break-all font-mono">QR ID: {qr.publicId}</p>
            </div>
          </div>
        ) : null}
        <div className="rounded-xl border bg-muted/10 p-3">
          <p className="font-medium">Weekly teaching schedule</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <select className="h-9 rounded-md border bg-background px-2 text-sm" value={dayOfWeek} onChange={(e) => setDayOfWeek(e.target.value)}>{['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => <option key={day} value={index}>{day}</option>)}</select>
            <input className="h-9 rounded-md border bg-background px-2 text-sm" type="time" value={`${String(Math.floor(Number(scheduleStart) / 60)).padStart(2, '0')}:${String(Number(scheduleStart) % 60).padStart(2, '0')}`} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); setScheduleStart(String(h * 60 + m)); }} />
            <input className="h-9 rounded-md border bg-background px-2 text-sm" type="time" value={`${String(Math.floor(Number(scheduleEnd) / 60)).padStart(2, '0')}:${String(Number(scheduleEnd) % 60).padStart(2, '0')}`} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); setScheduleEnd(String(h * 60 + m)); }} />
            <Button size="sm" disabled={Number(scheduleEnd) <= Number(scheduleStart) || createSchedule.isPending} onClick={() => createSchedule.mutate({ dayOfWeek: Number(dayOfWeek), startMinute: Number(scheduleStart), endMinute: Number(scheduleEnd) })}>Add time</Button>
          </div>
          <div className="mt-3 space-y-2">
            {(schedules.data?.data ?? []).map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background p-2 text-sm">
                <div><p className="font-medium">{['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][item.dayOfWeek]}</p><p className="text-xs text-muted-foreground">{String(Math.floor(item.startMinute / 60)).padStart(2, '0')}:{String(item.startMinute % 60).padStart(2, '0')} – {String(Math.floor(item.endMinute / 60)).padStart(2, '0')}:{String(item.endMinute % 60).padStart(2, '0')}</p></div>
                <Button size="sm" variant="outline" onClick={() => createScheduleQr.mutate(item.id, { onSuccess: (response: any) => setScheduleQr(response.data) })}><QrCode className="size-4" /> Schedule QR</Button>
              </div>
            ))}
          </div>
          {scheduleQr?.courseId === course.id ? <div className="mt-3 flex items-center gap-3 rounded-lg border bg-background p-2"><img src={scheduleQr.dataUrl} alt="Schedule attendance QR" className="h-24 w-24 bg-white p-1" /><div className="text-xs text-muted-foreground"><p>Schedule ID: {scheduleQr.scheduleId}</p><p className="break-all font-mono">QR ID: {scheduleQr.publicId}</p></div></div> : null}
        </div>
        {attendance.data?.data.length ? (
          <div className="border-t pt-3 text-sm">
            <p className="font-medium">Attendance recorded</p>
            {attendance.data.data.map((entry) => (
              <p key={entry.id} className="text-muted-foreground">
                {entry.employeeName} ·{' '}
                {new Date(entry.attendedAt).toLocaleString()}
              </p>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
