import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/page-header'
import { CoursesList } from '@/features/courses/courses-list'
export const Route = createFileRoute('/(app)/_layout/courses/')({ component: () => <div className="space-y-6"><PageHeader title="Courses" description="Manage classes and employee enrollment" /><CoursesList /></div> })
