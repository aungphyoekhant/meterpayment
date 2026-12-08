import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { ManagedUserDetailPage } from '@/features/auth/managed-user-detail-page'

function UserDetailRoute() { const { id } = Route.useParams(); return <div className="space-y-6"><PageHeader title="User details" description="Review role, contact, and NFC eligibility" /><ManagedUserDetailPage id={Number(id)} /></div> }
export const Route = createFileRoute('/(app)/_layout/users/$id')({ component: UserDetailRoute, head: () => ({ meta: [{ title: 'User details · Meter Payment' }] }) })
