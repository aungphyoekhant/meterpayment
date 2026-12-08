import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { ManagedUsersList } from '@/features/auth/managed-users-list'

function UsersPage() { return <div className="space-y-6"><PageHeader title="Users" description="Manage customers, employees, and cashiers for NFC workflows" /><ManagedUsersList /></div> }
export const Route = createFileRoute('/(app)/_layout/users/')({ component: UsersPage, head: () => ({ meta: [{ title: 'Users · Meter Payment' }] }) })
