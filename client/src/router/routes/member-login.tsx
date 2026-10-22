import { createFileRoute, Link } from '@tanstack/react-router'
import { MemberLoginForm } from '@/features/meter/member-login-form'

function MemberLogin() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-sm space-y-4">
        <MemberLoginForm />
        <p className="text-center text-sm text-muted-foreground">
          <Link to="/login" className="underline underline-offset-4">
            Operator sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

export const Route = createFileRoute('/member-login')({
  component: MemberLogin,
})
