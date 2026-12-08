import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/page-header'
import { CourseFormPage } from '@/features/courses/course-form-page'
import { coursesService } from '@/services/courses.service'
export const Route = createFileRoute('/(app)/_layout/courses/$id/edit')({ component: () => { const { id } = Route.useParams(); const query = useQuery({ queryKey: ['course', id], queryFn: () => coursesService.get(Number(id)) }); return <div className="space-y-6"><PageHeader title="Edit course" description="Update class details and availability" />{query.data?.data ? <CourseFormPage course={query.data.data} /> : <p className="text-sm text-muted-foreground">Loading course…</p>}</div> } })
