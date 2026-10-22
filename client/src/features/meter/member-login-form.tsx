import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'

import { metersService } from '@/services/meters.service'
import { ApiError } from '@/services/api-error'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'

const memberLoginSchema = z.object({
  meterNumber: z.string().min(1, 'Meter number is required'),
  phone: z
    .string()
    .regex(/^09\d{6,10}$/, 'Enter the phone number registered for this meter'),
})

export type MemberLoginValues = z.infer<typeof memberLoginSchema>

export function MemberLoginForm() {
  const [serverError, setServerError] = useState<string | null>(null)
  const [found, setFound] = useState<{ meterNumber: string; memberName: string; phone: string | null } | null>(null)

  const form = useForm<MemberLoginValues>({
    resolver: zodResolver(memberLoginSchema),
    defaultValues: { meterNumber: '', phone: '' },
  })

  const login = useMutation({
    mutationFn: (values: MemberLoginValues) => metersService.memberLogin(values),
    onSuccess: (response) => {
      setServerError(null)
      setFound(response.data)
    },
    onError: (error) => {
      setFound(null)
      setServerError(ApiError.from(error))
    },
  })

  const { register, handleSubmit, formState: { errors, isSubmitting } } = form

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Member sign in</CardTitle>
        <CardDescription>Look up your meter with its number and phone</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit((values) => login.mutate(values))} className="space-y-4">
          {serverError ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p> : null}

          {found ? (
            <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
              <p className="font-medium">{found.memberName}</p>
              <p className="text-muted-foreground">Meter {found.meterNumber}</p>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="ml-meter">Meter number</Label>
            <Input id="ml-meter" {...register('meterNumber')} />
            {errors.meterNumber ? <p className="text-sm text-destructive">{errors.meterNumber.message}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="ml-phone">Phone</Label>
            <Input id="ml-phone" {...register('phone')} />
            {errors.phone ? <p className="text-sm text-destructive">{errors.phone.message}</p> : null}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting || login.isPending}>
            {login.isPending ? 'Looking up…' : 'Look up meter'}
          </Button>
        </form>

        <Separator className="my-4" />
        <p className="text-center text-xs text-muted-foreground">
          Staff sign in is on the operator login page.
        </p>
      </CardContent>
    </Card>
  )
}
