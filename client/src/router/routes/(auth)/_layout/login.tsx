import { createFileRoute, Link } from '@tanstack/react-router'
import { LoginForm } from '@/features/auth/login-form'

function Login() {
  return (
    <div className="w-full max-w-sm space-y-4">
      <LoginForm />
      <p className="text-center text-sm text-muted-foreground">
        No account yet?{' '}
        <Link to="/register" className="underline underline-offset-4">
          Register
        </Link>
      </p>
    </div>
  )
}

export const Route = createFileRoute('/(auth)/_layout/login')({
  component: Login,
  head: () => ({ meta: [{ title: 'Sign in · Meter Payment' }] }),
})
