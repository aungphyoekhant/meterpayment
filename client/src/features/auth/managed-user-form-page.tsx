import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import { authService } from '@/services/auth.service'
import { errorMessage } from '@/services/api-error'
import { useApiMutation } from '@/hooks/use-api-mutation'
import { FormPageShell } from '@/components/form-page-shell'
import { FormField } from '@/components/form-field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().optional(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['MEMBER', 'EMPLOYEE', 'CASHIER']),
})

type Values = z.infer<typeof schema>

export function ManagedUserFormPage() {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', phone: '', password: '', role: 'MEMBER' } })
  const save = useApiMutation({ mutationFn: authService.createManagedUser, successMessage: 'User created', onSuccess: () => void navigate({ to: '/nfc/new' }), onError: (reason) => setError(errorMessage(reason)) })
  const submit = form.handleSubmit((values) => { setError(null); save.mutate(values) })

  return <FormPageShell title="Create user" description="Create a customer, employee, or cashier who can be assigned to NFC workflows." error={error} submitLabel="Create user" pending={save.isPending} onCancel={() => void navigate({ to: '/nfc/new' })} onSubmit={submit}>
    <FormField id="managed-user-name" label="Full name" error={form.formState.errors.name?.message}><Input id="managed-user-name" {...form.register('name')} placeholder="Example Employee" /></FormField>
    <FormField id="managed-user-email" label="Email" error={form.formState.errors.email?.message}><Input id="managed-user-email" type="email" {...form.register('email')} placeholder="employee@example.com" /></FormField>
    <FormField id="managed-user-phone" label="Phone (optional)"><Input id="managed-user-phone" {...form.register('phone')} placeholder="09123456789" /></FormField>
    <FormField id="managed-user-password" label="Temporary password" error={form.formState.errors.password?.message} hint="The user can sign in with this password."><Input id="managed-user-password" type="password" {...form.register('password')} /></FormField>
    <FormField id="managed-user-role" label="Role" hint="Employee users can receive employee NFC cards.">
      <Select value={form.watch('role')} onValueChange={(value) => form.setValue('role', value as Values['role'], { shouldValidate: true })}><SelectTrigger id="managed-user-role" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="MEMBER">Customer / Member</SelectItem><SelectItem value="EMPLOYEE">Employee</SelectItem><SelectItem value="CASHIER">Cashier</SelectItem></SelectContent></Select>
    </FormField>
  </FormPageShell>
}
