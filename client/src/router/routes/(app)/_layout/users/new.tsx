import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { ManagedUserFormPage } from '@/features/auth/managed-user-form-page'

function CreateUserPage() {
  return <div className="space-y-6"><PageHeader title="Create user" description="Add a customer or employee for NFC assignment" /><ManagedUserFormPage /></div>
}

export const Route = createFileRoute('/(app)/_layout/users/new')({
  component: CreateUserPage,
  head: () => ({ meta: [{ title: 'Create user · Meter Payment' }] }),
})
