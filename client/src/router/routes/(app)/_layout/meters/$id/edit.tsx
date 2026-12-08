import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/page-header'
import { MeterFormPage } from '@/features/meter/meter-form-page'
import { metersService } from '@/services/meters.service'

function EditMeterPage() {
  const { id } = Route.useParams()
  const query = useQuery({ queryKey: ['meter', id], queryFn: () => metersService.get(Number(id)) })

  return <div className="space-y-6"><PageHeader title="Edit meter" description="Update meter details on a dedicated page" />{query.isLoading ? <p className="text-sm text-muted-foreground">Loading meter…</p> : query.isError ? <p className="rounded-md bg-destructive/10 p-4 text-sm text-destructive">Could not load this meter.</p> : <MeterFormPage meter={query.data?.data} />}</div>
}

export const Route = createFileRoute('/(app)/_layout/meters/$id/edit')({
  component: EditMeterPage,
  head: () => ({ meta: [{ title: 'Edit meter · Meter Payment' }] }),
})
