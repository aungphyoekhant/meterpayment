import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, BookOpen, CheckCircle2, ScanLine, Wallet, X } from 'lucide-react';
import { coursesService } from '@/services/courses.service';
import { paymentAccountsService } from '@/services/payment-accounts.service';
import { useApiMutation } from '@/hooks/use-api-mutation';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmployeeCourseCard } from './employee-course-card';
import { errorMessage } from '@/services/api-error';
import { nfcService } from '@/services/nfc.service';

export function EmployeeCoursesPage() {
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<
    'CASH' | 'KPAY' | 'WAVE' | 'CBPAY' | 'NFC'
  >('KPAY');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [joiningCourseId, setJoiningCourseId] = useState<number | null>(null);
  const [qrData, setQrData] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [enrollmentError, setEnrollmentError] = useState<string | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const courses = useQuery({
    queryKey: ['courses', 'active'],
    queryFn: () => coursesService.list('ACTIVE'),
  });
  const mine = useQuery({
    queryKey: ['courses', 'mine'],
    queryFn: coursesService.mine,
  });
  const paymentAccounts = useQuery({
    queryKey: ['payment-accounts'],
    queryFn: paymentAccountsService.list,
  });
  const nfcCard = useQuery({
    queryKey: ['nfc-card', 'me'],
    queryFn: nfcService.myEmployeeCard,
  });
  const coursePayment = useApiMutation({
    mutationFn: ({ courseId }: { courseId: number }) =>
      coursesService.pay(courseId, {
        paymentMethod,
        receiptNumber: paymentRef.trim(),
        file: receiptFile ?? undefined,
      }),
    successMessage: 'Course payment submitted',
    invalidate: [
      ['courses', 'mine'],
      ['course-enrollments'],
      ['card-wallet', 'me'],
    ],
    onSuccess: (response) => {
      if (paymentMethod !== 'NFC') return;
      setPaymentNotice(
        response.data.balanceAfter
          ? `NFC payment successful. Remaining card balance: ${Number(response.data.balanceAfter).toLocaleString()} MMK.`
          : 'NFC payment successful.',
      );
    },
    onError: (reason) => {
      setPaymentNotice(null);
      setEnrollmentError(errorMessage(reason));
    },
  });
  const enroll = useApiMutation({
    mutationFn: ({ id, ref }: { id: number; ref: string }) =>
      coursesService.enroll(id, ref),
    successMessage: 'Enrollment request submitted',
    invalidate: [['courses', 'mine']],
    onError: (reason) => setEnrollmentError(errorMessage(reason)),
  });
  const scan = useApiMutation({
    mutationFn: coursesService.scanAttendance,
    successMessage: 'Course attendance recorded successfully',
    invalidate: [['courses', 'mine']],
    onSuccess: (response) => {
      setScanMessage(`${response.data.employeeName} is marked present.`);
      setQrData('');
    },
    onError: (reason) => setError(errorMessage(reason)),
  });
  useEffect(() => {
    if (!cameraOpen) return;
    const Detector = (
      window as unknown as {
        BarcodeDetector?: new (options?: { formats: string[] }) => {
          detect(
            source: HTMLVideoElement,
          ): Promise<Array<{ rawValue: string }>>;
        };
      }
    ).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setError(
        'Camera QR scanning is not supported in this browser. Paste the QR contents instead.',
      );
      setCameraOpen(false);
      return;
    }
    let stopped = false;
    let stream: MediaStream | undefined;
    const detector = new Detector({ formats: ['qr_code'] });
    const scanCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        while (!stopped) {
          const results = await detector.detect(videoRef.current);
          const value = results[0]?.rawValue;
          if (value) {
            setQrData(value);
            setCameraOpen(false);
            scan.mutate(value);
            break;
          }
          await new Promise((resolve) => window.setTimeout(resolve, 350));
        }
      } catch (reason) {
        if (!stopped) setError(errorMessage(reason));
      }
    };
    void scanCamera();
    return () => {
      stopped = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraOpen]);
  const enrollments = mine.data?.data ?? [];
  const available = courses.data?.data ?? [];
  const catalogueError = courses.isError || mine.isError;
  const catalogueLoading = courses.isPending || mine.isPending;

  function joinCourse(courseId: number) {
    if (enroll.isPending || coursePayment.isPending) return;
    if (paymentMethod === 'NFC' && !nfcCard.data?.data) {
      setEnrollmentError('An active employee NFC card is required for NFC payment.');
      return;
    }
    if (paymentMethod !== 'NFC' && (!paymentRef.trim() || !receiptFile)) {
      setEnrollmentError('Enter the payment reference and upload the receipt image before joining this course.');
      return;
    }
    setEnrollmentError(null);
    setPaymentNotice(null);
    setJoiningCourseId(courseId);
    enroll.mutate(
      { id: courseId, ref: paymentMethod === 'NFC' ? `NFC-${nfcCard.data?.data?.publicId}` : paymentRef.trim() },
      { onSuccess: ({ data }) => coursePayment.mutate({ courseId: data.courseId }) },
    );
  }

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden rounded-2xl border-primary/20 bg-gradient-to-br from-primary/[0.12] via-card to-card">
        <CardContent className="p-5 sm:p-6">
          <CardTitle className="flex items-center gap-2"><Wallet aria-hidden="true" className="size-5 text-primary" /> Course payment</CardTitle>
          <CardDescription className="mt-1">
            Select a payment method once, then choose the course you want to join.
          </CardDescription>
          <div className="mt-5 max-w-xl rounded-xl border bg-background/70 p-4">
            <Input
              value={paymentRef}
              onChange={(event) => setPaymentRef(event.target.value)}
              placeholder="Payment reference"
              aria-describedby="payment-reference-help"
            />
            <p
              id="payment-reference-help"
              className="mt-1 text-xs text-muted-foreground"
            >
              Enter the payment reference from your transfer receipt before
              joining.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-medium">
                Payment method
                <select
                  className="h-9 rounded-lg border bg-background px-3 text-sm"
                  value={paymentMethod}
                  onChange={(event) =>
                    setPaymentMethod(event.target.value as typeof paymentMethod)
                  }
                >
                  <option value="KPAY">KPAY</option>
                  <option value="WAVE">WAVE</option>
                  <option value="CBPAY">CBPAY</option>
                  <option value="CASH">Cash</option>
                  <option value="NFC">My NFC card</option>
                </select>
              </label>
              {paymentMethod !== 'NFC' ? <label className="flex flex-col gap-1 text-sm font-medium">
                Receipt image
                <input
                  className="h-9 rounded-lg border bg-background px-3 py-1 text-sm"
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    setReceiptFile(event.target.files?.[0] ?? null)
                  }
                />
              </label> : <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm"><p className="font-medium">{nfcCard.data?.data ? 'Active NFC card found' : 'No active NFC card'}</p><p className="text-xs text-muted-foreground">{nfcCard.data?.data?.cardIdentifier ?? 'Ask your owner to assign an employee NFC card.'}</p></div>}
            </div>
            {paymentMethod === 'NFC' ? <p className="mt-3 text-xs text-muted-foreground">The course fee is deducted from your NFC card wallet immediately. Your enrollment activates when the payment succeeds.</p> : null}
            {paymentMethod !== 'NFC' && paymentAccounts.data?.data.length ? (
              <p className="mt-2 text-xs text-muted-foreground">
                Pay the exact course fee to{' '}
                {paymentAccounts.data.data
                  .map(
                    (account) =>
                      `${account.paymentMethod}: ${account.accountNumber}`,
                  )
                  .join(' · ')}{' '}
                and upload the receipt.
              </p>
            ) : null}
          </div>
          {enrollmentError ? (
            <p role="alert" className="mt-2 text-sm text-destructive">{enrollmentError}</p>
          ) : null}
          {paymentNotice ? (
            <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">
              {paymentNotice}
            </p>
          ) : null}
        </CardContent>
      </Card>
      <Card className="overflow-hidden rounded-2xl border-primary/20">
        <CardHeader className="border-b bg-muted/20">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ScanLine className="size-5 text-primary" /> Course attendance
              </CardTitle>
              <CardDescription className="mt-1">
                Scan the course QR code shown by your Owner after your
                enrollment is approved.
              </CardDescription>
            </div>
            <div className="hidden rounded-xl bg-primary/10 p-2 text-primary sm:block">
              <ScanLine className="size-5" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 p-5 sm:p-6">
          {cameraOpen ? (
            <div className="space-y-3">
              <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-black ring-1 ring-primary/30">
                <video
                  ref={videoRef}
                  className="aspect-[4/3] w-full object-cover"
                  muted
                  playsInline
                />
                <div className="pointer-events-none absolute inset-7 rounded-xl border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.28)]" />
                <p className="absolute inset-x-0 bottom-3 text-center text-xs font-medium text-white drop-shadow">
                  Place the course QR inside the frame
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCameraOpen(false)}
              >
                <X className="size-4" />
                Cancel scan
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-primary/30 bg-primary/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">Ready to check in?</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Allow camera access, then point it at the course QR.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => {
                  setError(null);
                  setScanMessage(null);
                  setCameraOpen(true);
                }}
                disabled={scan.isPending}
              >
                <ScanLine className="size-4" />
                Start scanner
              </Button>
            </div>
          )}
          <div className="relative flex items-center gap-3 py-1 text-xs uppercase tracking-wide text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
            <span>Manual fallback</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={qrData}
              onChange={(event) => setQrData(event.target.value)}
              placeholder="Paste the QR contents"
              aria-label="Course QR contents"
            />
            <Button
              className="sm:shrink-0"
              disabled={!qrData.trim() || scan.isPending}
              onClick={() => {
                setError(null);
                setScanMessage(null);
                scan.mutate(qrData.trim());
              }}
            >
              {scan.isPending ? 'Checking…' : 'Check in'}
            </Button>
          </div>
          {scanMessage ? (
            <p className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="size-4 shrink-0" />
              {scanMessage}
            </p>
          ) : null}
          {error ? (
            <p className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              {error}
            </p>
          ) : null}
        </CardContent>
      </Card>
      <section aria-labelledby="available-courses" className="space-y-3">
        <h2 id="available-courses" className="flex items-center gap-2 text-xl font-semibold text-foreground">
          <BookOpen aria-hidden="true" className="size-5 text-primary" /> Available courses
        </h2>
        {catalogueError ? (
          <div className="space-y-2 rounded-2xl border bg-card p-5">
            <p role="alert" className="text-destructive">Could not load courses or your enrollment status.</p>
            <Button variant="outline" onClick={() => void Promise.all([courses.refetch(), mine.refetch()])}>Try again</Button>
          </div>
        ) : catalogueLoading ? (
          <div role="status" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <span className="sr-only">Loading courses…</span>
            <Skeleton aria-hidden="true" className="h-60 rounded-3xl" />
            <Skeleton aria-hidden="true" className="h-60 rounded-3xl" />
          </div>
        ) : available.length ? (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {available.map((course) => (
              <li key={course.id} className="min-w-0">
                <EmployeeCourseCard
                  course={course}
                  status={enrollments.find((item) => item.courseId === course.id)?.status}
                  busy={enroll.isPending || coursePayment.isPending}
                  submitting={joiningCourseId === course.id && (enroll.isPending || coursePayment.isPending)}
                  onJoin={() => joinCourse(course.id)}
                />
              </li>
            ))}
          </ul>
        ) : <p className="rounded-2xl border border-dashed bg-card p-5 text-muted-foreground">No courses are open for enrollment right now.</p>}
      </section>
    </div>
  );
}
