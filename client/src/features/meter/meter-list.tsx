import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Link } from '@tanstack/react-router'

import { metersService } from '@/services/meters.service'
import { ApiError } from '@/services/api-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { MeterCreateDialog } from './meter-form'
import { EditMeterDialog } from './meter-edit-dialog'
import { MeterImportExport } from './meter-import-export'
import type { Meter } from '@/types'

export function MeterList() {
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editingMeter, setEditingMeter] = useState<Meter | null>(null)
  const [deletingMeter, setDeletingMeter] = useState<Meter | null>(null)

  const queryClient = useQueryClient()

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['meters', 'all', { search }],
    queryFn: () => metersService.list({ search: search || undefined, limit: 50 }),
    staleTime: 30_000,
  })

  const remove = useMutation({
    mutationFn: (id: number) => metersService.remove(id),
    onSuccess: () => {
      toast.success('Meter deleted')
      void queryClient.invalidateQueries({ queryKey: ['meters'] })
      setDeletingMeter(null)
    },
    onError: (error) => toast.error(ApiError.from(error)),
  })

  const meters = data?.data.data ?? []
  const meta = data?.data.meta

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Input placeholder="Search by member name…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
        <div className="flex items-center gap-2">
          <MeterImportExport />
          <Button onClick={() => setCreateOpen(true)}>Create meter</Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm text-destructive">Failed to load meters: {String(error)}</p>
      ) : meters.length === 0 ? (
        <EmptyState title="No meters found" description="Create a meter to start recording readings." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Meter no.</TableHead>
              <TableHead>Member</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {meters.map((meter) => (
              <TableRow key={meter.id}>
                <TableCell className="font-medium">{meter.meterNumber}</TableCell>
                <TableCell>{meter.memberName}</TableCell>
                <TableCell>{meter.phone ?? '—'}</TableCell>
                <TableCell>{meter.address ?? '—'}</TableCell>
                <TableCell>
                  <Badge variant={meter.status === 'ACTIVE' ? 'default' : 'secondary'}>
                    {meter.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" asChild>
                      <Link to="/meters/$id" params={{ id: String(meter.id) }}>
                        View
                      </Link>
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditingMeter(meter)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setDeletingMeter(meter)}>
                      Delete
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <p className="text-sm text-muted-foreground">
        {meta ? `${meta.total} meter(s) · page ${meta.page} of ${meta.totalPages}` : ''}
      </p>

      <MeterCreateDialog open={createOpen} onOpenChange={setCreateOpen} />
      {editingMeter ? (
        <EditMeterDialog meter={editingMeter} open={!!editingMeter} onOpenChange={(open) => { if (!open) setEditingMeter(null) }} />
      ) : null}

      <ConfirmDialog
        open={!!deletingMeter}
        onOpenChange={(open) => { if (!open) setDeletingMeter(null) }}
        onConfirm={() => deletingMeter && remove.mutate(deletingMeter.id)}
        pending={remove.isPending}
        title="Delete meter"
        description={`Delete meter ${deletingMeter?.meterNumber ?? ''}? This cannot be undone.`}
        confirmLabel="Delete"
      />
    </div>
  )
}
