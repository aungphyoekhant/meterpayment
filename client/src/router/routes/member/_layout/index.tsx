import { createFileRoute } from '@tanstack/react-router'

import { MemberDashboard } from '@/features/member/member-dashboard'

function MemberHome() {
  return <MemberDashboard />
}

export const Route = createFileRoute('/member/_layout/')({
  component: MemberHome,
})
