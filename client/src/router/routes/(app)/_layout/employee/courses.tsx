import { createFileRoute, redirect } from '@tanstack/react-router'
import { getUser } from '@/features/auth/session'
import { PageHeader } from '@/components/page-header'
import { EmployeeCoursesPage } from '@/features/courses/employee-courses-page'
export const Route = createFileRoute('/(app)/_layout/employee/courses')({ beforeLoad: () => { if (getUser()?.role !== 'EMPLOYEE') throw redirect({ to: '/dashboard' }) }, component: () => <div className="space-y-6"><PageHeader title="Courses" description="Join employee classes after submitting payment" /><EmployeeCoursesPage /></div> })
