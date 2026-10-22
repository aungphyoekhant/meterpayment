import { createFileRoute } from '@tanstack/react-router'

import { MemberBills } from '@/features/member/member-bills'
import { PageHeader } from '@/components/page-header'

function MemberBillsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="My bills"
        description="Previous readings, consumption and what is still to pay"
      />
      <MemberBills />
    </div>
  )
}

export const Route = createFileRoute('/member/_layout/bills')({
  component: MemberBillsPage,
})
