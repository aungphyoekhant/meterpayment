import { createFileRoute, Link } from '@tanstack/react-router'
import { RegisterForm } from '@/features/auth/register-form'

function Register() {
  return (
    <div className="w-full max-w-sm space-y-4">
      <RegisterForm />
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link to="/login" className="underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  )
}

export const Route = createFileRoute('/(auth)/_layout/register')({
  component: Register,
  head: () => ({ meta: [{ title: 'Register · Meter Payment' }] }),
})
