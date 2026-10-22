import { createFileRoute, Link } from '@tanstack/react-router'

import { MemberLoginForm } from '@/features/member/member-login-form'

function MemberLogin() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 p-4">
      <div className="text-center">
        <h1 className="text-xl font-semibold">Meter Payment</h1>
        <p className="text-sm text-muted-foreground">
          Look up your meter to see your bills and pay
        </p>
      </div>

      <div className="w-full max-w-sm space-y-4">
        <MemberLoginForm />
        <p className="text-center text-sm text-muted-foreground">
          <Link to="/login" className="underline underline-offset-4">
            Staff sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

export const head = () => ({
  meta: [{ title: 'Member sign in · Meter Payment' }],
})

export const Route = createFileRoute('/member/login')({
  component: MemberLogin,
  head: () => ({ meta: [{ title: 'Member sign in · Meter Payment' }] }),
})
