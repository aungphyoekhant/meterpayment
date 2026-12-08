import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { registerSchema, type RegisterFormValues } from './schemas'
import { authService } from '@/services/auth.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/form-field'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export function RegisterForm() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      registrationKey: '',
    },
  })

  const register = useApiMutation({
    mutationFn: authService.register,
    onSuccess: () => navigate({ to: '/login' }),
    onError: (error) => setServerError(errorMessage(error)),
  })

  const { register: registerField, handleSubmit, formState: { errors, isSubmitting } } = form

  const fields = [
    { id: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
    { id: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
    { id: 'phone', label: 'Phone (optional)', type: 'tel', autoComplete: 'tel' },
    { id: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
    { id: 'confirmPassword', label: 'Confirm password', type: 'password', autoComplete: 'new-password' },
    { id: 'registrationKey', label: 'Registration key', type: 'password', autoComplete: 'off' },
  ] as const

  const onSubmit = handleSubmit((values) => {
    setServerError(null)
    // The backend has no confirmPassword field.
    const { confirmPassword: _confirm, ...payload } = values
    register.mutate(payload)
  })

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Create account</CardTitle>
        <CardDescription>Register a new owner account</CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          {fields.map((field) => (
            <FormField
              key={field.id}
              id={field.id}
              label={field.label}
              error={errors[field.id]?.message}
            >
              <Input
                id={field.id}
                type={field.type}
                autoComplete={field.autoComplete}
                {...registerField(field.id)}
              />
            </FormField>
          ))}

          <Button type="submit" className="w-full" disabled={isSubmitting || register.isPending}>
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
