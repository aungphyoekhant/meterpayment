import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { CourseFormPage } from '@/features/courses/course-form-page'
export const Route = createFileRoute('/(app)/_layout/courses/new')({ component: () => <div className="space-y-6"><PageHeader title="Create course" description="Add a class employees can join" /><CourseFormPage /></div> })
