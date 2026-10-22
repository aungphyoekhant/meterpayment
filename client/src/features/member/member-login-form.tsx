import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'

import { metersService } from '@/services/meters.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { saveMemberMeter } from './session'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/form-field'

const memberLoginSchema = z.object({
  meterNumber: z.string().min(1, 'Meter number is required'),
  phone: z
    .string()
    .regex(/^09\d{6,10}$/, 'Enter the phone number registered for this meter'),
})

export type MemberLoginValues = z.infer<typeof memberLoginSchema>

export function MemberLoginForm() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<MemberLoginValues>({
    resolver: zodResolver(memberLoginSchema),
    defaultValues: { meterNumber: '', phone: '' },
  })

  const login = useApiMutation({
    mutationFn: (values: MemberLoginValues) => metersService.memberLogin(values),
    onSuccess: (response) => {
      setServerError(null)
      saveMemberMeter(response.data)
      navigate({ to: '/member' })
    },
    onError: (error) => setServerError(errorMessage(error)),
  })

  const { register, handleSubmit, formState: { errors, isSubmitting } } = form

  const onSubmit = handleSubmit((values) => {
    setServerError(null)
    login.mutate(values)
  })

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Member sign in</CardTitle>
        <CardDescription>Look up your meter with its number and phone</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          {serverError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <FormField
            id="ml-meter"
            label="Meter number"
            error={errors.meterNumber?.message}
          >
            <Input id="ml-meter" {...register('meterNumber')} />
          </FormField>

          <FormField id="ml-phone" label="Phone" error={errors.phone?.message}>
            <Input id="ml-phone" {...register('phone')} />
          </FormField>

          <Button type="submit" className="w-full" disabled={isSubmitting || login.isPending}>
            {login.isPending ? 'Looking up…' : 'Continue'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
