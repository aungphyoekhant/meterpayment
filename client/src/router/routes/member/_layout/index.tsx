import { createFileRoute } from '@tanstack/react-router'

import { MemberDashboard } from '@/features/member/member-dashboard'

function MemberHome() {
  return <MemberDashboard />
}

export const head = () => ({
  meta: [{ title: 'My account · Meter Payment' }],
})

export const Route = createFileRoute('/member/_layout/')({
  component: MemberHome,
  head: () => ({ meta: [{ title: 'My account · Meter Payment' }] }),
})
