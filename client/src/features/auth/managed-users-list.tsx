import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { UserPlus, Users } from 'lucide-react'

import { usersService } from '@/services/users.service'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import type { ManagedUser } from '@/types'

export function ManagedUsersList() {
  const query = useQuery({ queryKey: ['managed-users'], queryFn: usersService.list, staleTime: 30_000 })
  const users = query.data?.data ?? []
  const columns: DataTableColumn<ManagedUser>[] = [
    { key: 'name', header: 'User', searchText: (user) => `${user.name} ${user.email}`, sortValue: (user) => user.name, cell: (user) => <div><p className="font-medium">{user.name}</p><p className="text-xs text-muted-foreground">{user.email}</p></div> },
    { key: 'role', header: 'Role', searchText: (user) => user.role, sortValue: (user) => user.role, cell: (user) => <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">{user.role === 'MEMBER' ? 'CUSTOMER / MEMBER' : user.role}</span> },
    { key: 'phone', header: 'Phone', cell: (user) => user.phone ?? '—' },
    { key: 'status', header: 'Status', sortValue: (user) => user.status, cell: (user) => <StatusBadge status={user.status} /> },
    { key: 'actions', header: 'Actions', align: 'right', cell: (user) => <Button size="sm" variant="outline" asChild><Link to="/users/$id" params={{ id: String(user.id) }}>View details</Link></Button> },
  ]
  return <Card className="rounded-2xl"><CardContent className="p-4 sm:p-6"><DataTable columns={columns} rows={users} rowKey={(user) => user.id} isLoading={query.isLoading} error={query.isError ? query.error : undefined} onRetry={() => void query.refetch()} searchPlaceholder="Search name, email or role…" toolbar={<Button asChild><Link to="/users/new"><UserPlus className="size-4" />Create user</Link></Button>} empty={<EmptyState icon={<Users className="size-7" />} title="No managed users" description="Create a customer or employee before assigning NFC cards." action={<Button asChild><Link to="/users/new">Create first user</Link></Button>} />} /></CardContent></Card>
}
