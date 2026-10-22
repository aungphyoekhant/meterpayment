import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { AxiosError } from 'axios'

import { registerSchema, type RegisterFormValues } from './schemas'
import { authService } from '@/services/auth.service'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

function messageFromError(error: unknown): string {
  if (error instanceof AxiosError && error.response?.data) {
    const data = error.response.data as { message?: string | string[] }
    if (Array.isArray(data.message)) return data.message.join(', ')
    if (typeof data.message === 'string') return data.message
  }
  return 'Something went wrong. Please try again.'
}

export function RegisterForm() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', phone: '', password: '', confirmPassword: '' },
  })

  const register = useMutation({
    mutationFn: authService.register,
    onSuccess: () => navigate({ to: '/login' }),
    onError: (error) => setServerError(messageFromError(error)),
  })

  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = form

  const fields = [
    { id: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
    { id: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
    { id: 'phone', label: 'Phone (optional)', type: 'tel', autoComplete: 'tel' },
    { id: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
    {
      id: 'confirmPassword',
      label: 'Confirm password',
      type: 'password',
      autoComplete: 'new-password',
    },
  ] as const

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Create account</CardTitle>
        <CardDescription>Register a new owner account</CardDescription>
      </CardHeader>

      <CardContent>
        <form
          onSubmit={handleSubmit((values) => {
            setServerError(null)
            // The backend has no confirmPassword field.
            const { confirmPassword: _confirm, ...payload } = values
            register.mutate(payload)
          })}
          className="space-y-4"
        >
          {serverError && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          )}

          {fields.map((field) => (
            <div key={field.id} className="space-y-2">
              <Label htmlFor={field.id}>{field.label}</Label>
              <Input
                id={field.id}
                type={field.type}
                autoComplete={field.autoComplete}
                {...registerField(field.id)}
              />
              {errors[field.id] && (
                <p className="text-sm text-destructive">
                  {errors[field.id]?.message}
                </p>
              )}
            </div>
          ))}

          <Button type="submit" className="w-full" disabled={register.isPending}>
            {register.isPending ? 'Creating…' : 'Create account'}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center text-sm text-muted-foreground">
        Already registered?{' '}
        <Link to="/login" className="ml-1 underline underline-offset-4">
          Sign in
        </Link>
      </CardFooter>
    </Card>
  )
}
